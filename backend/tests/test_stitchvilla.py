from datetime import datetime, timedelta, timezone
from fastapi.testclient import TestClient
from app.main import app


client = TestClient(app)


def login_as(identifier: str, password: str = "imran@fv26") -> dict:
    resp = client.post("/api/auth/login", json={"identifier": identifier, "password": password})
    assert resp.status_code == 200, resp.text
    return resp.json()


def test_health_and_public_info():
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["product"] == "StitchVilla"

    pub = client.get("/api/public/info")
    assert pub.status_code == 200
    assert pub.json()["shop"]["shopName"] == "Fashion Villa"
    assert len(pub.json()["services"]) >= 5


def test_auth_refresh_and_rbac_enforcement():
    with TestClient(app) as c:
        tailor_auth = c.post("/api/auth/login", json={"identifier": "9835200001", "password": "imran@fv26"}).json()
        headers = {"Authorization": f"Bearer {tailor_auth['accessToken']}"}

        # Tailor cannot access customer directory or billing
        assert c.get("/api/customers", headers=headers).status_code == 403
        assert c.get("/api/payments", headers=headers).status_code == 403
        assert c.get("/api/settings/audit-logs", headers=headers).status_code == 403

        # Tailor can view own dashboard & assigned garments
        dash = c.get("/api/dashboard/summary", headers=headers)
        assert dash.status_code == 200
        assert dash.json()["role"] == "TAILOR"

        # Refresh token rotation works
        ref = c.post("/api/auth/refresh", json={"refresh_token": tailor_auth["refreshToken"]})
        assert ref.status_code == 200
        assert ref.json()["accessToken"] != tailor_auth["accessToken"]


def test_order_creation_rework_pdf_and_excel():
    with TestClient(app) as c:
        mgr = c.post("/api/auth/login", json={"identifier": "9835200005", "password": "manager@fv26"}).json()
        headers = {"Authorization": f"Bearer {mgr['accessToken']}"}

        customers = c.get("/api/customers", headers=headers).json()["customers"]
        cust_id = customers[0]["id"]
        due = (datetime.now(timezone.utc) + timedelta(days=5)).isoformat()

        # Manager exceeding discount limit (15%) is rejected
        bad_order = c.post(
            "/api/orders",
            headers=headers,
            json={
                "customerId": cust_id,
                "dueDate": due,
                "discountAmount": 500,
                "garments": [
                    {
                        "garmentType": "SHIRT",
                        "title": "Test Shirt",
                        "measurements": {"chest": 40},
                        "stitchingCharge": 1000,
                        "dueDate": due,
                    }
                ],
            },
        )
        assert bad_order.status_code == 403

        # Valid order creates 26FVxxxx + frozen snapshot + advance
        created = c.post(
            "/api/orders",
            headers=headers,
            json={
                "customerId": cust_id,
                "dueDate": due,
                "discountAmount": 100,
                "garments": [
                    {
                        "garmentType": "SHIRT",
                        "title": "Bespoke Poplin Shirt",
                        "measurements": {"chest": 40, "length": 28.5},
                        "stitchingCharge": 1000,
                        "dueDate": due,
                    }
                ],
                "fabrics": [
                    {
                        "fabricType": "Egyptian Cotton",
                        "color": "Sky Blue",
                        "metersReceived": 2.25,
                        "customerAcknowledged": True,
                    }
                ],
                "advancePayment": {"amount": 500, "method": "UPI", "referenceNo": "UPI-TEST-1"},
            },
        )
        assert created.status_code == 201, created.text
        order_id = created.json()["order"]["id"]
        order_num = created.json()["order"]["orderNumber"]
        assert len(order_num) >= 8 and order_num[2:4] == "FV"

        # ReportLab PDF generation works
        pdf_res = c.get(f"/api/orders/{order_id}/slip.pdf", headers=headers)
        assert pdf_res.status_code == 200
        assert pdf_res.headers["content-type"] == "application/pdf"
        assert pdf_res.content[:4] == b"%PDF"

        # Excel export works
        xlsx_res = c.get("/api/reports/export/orders.xlsx", headers=headers)
        assert xlsx_res.status_code == 200
        assert xlsx_res.content[:2] == b"PK"

        # Moving garment backward without rework reason fails
        detail = c.get(f"/api/orders/{order_id}", headers=headers).json()["order"]
        g_id = detail["garments"][0]["id"]
        bad_rework = c.patch(
            f"/api/garments/{g_id}/stage",
            headers=headers,
            json={"toStage": "ORDER_RECEIVED"},
        )
        assert bad_rework.status_code == 400


def test_catalogue_public_and_staff_flow():
    with TestClient(app) as c:
        pub = c.get("/api/public/catalogue")
        assert pub.status_code == 200
        assert len(pub.json()["items"]) >= 4

        mgr = c.post("/api/auth/login", json={"identifier": "9835200005", "password": "manager@fv26"}).json()
        headers = {"Authorization": f"Bearer {mgr['accessToken']}"}
        created = c.post(
            "/api/catalogue",
            headers=headers,
            data={
                "title": "Charcoal Bandhgala Coat",
                "category": "SUIT",
                "description": "Sharp mandarin collar ceremonial jacket",
                "fabricSuggestion": "3.0m Raymond Fine Wool",
                "startingPrice": "3800",
                "turnaroundDays": "6",
                "isFeatured": "true",
            },
        )
        assert created.status_code == 201, created.text
        assert created.json()["item"]["title"] == "Charcoal Bandhgala Coat"
