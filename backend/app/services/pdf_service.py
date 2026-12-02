import io
from pathlib import Path
import qrcode
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas


def generate_order_qr_png_bytes(track_url: str) -> bytes:
    img = qrcode.make(track_url, box_size=6, border=2)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)
    return buf.getvalue()


def generate_order_slip_pdf(
    *,
    order,
    shop,
    ledger: dict,
    track_url: str,
) -> bytes:
    """Generates a printable A4 Order Slip & Invoice PDF with QR code using ReportLab."""
    buffer = io.BytesIO()
    c = canvas.Canvas(buffer, pagesize=A4)
    width, height = A4

    # Header bar
    c.setFillColor(colors.HexColor("#111418"))
    c.rect(0, height - 34 * mm, width, 34 * mm, fill=1, stroke=0)

    logo_path = Path(__file__).resolve().parent.parent / "assets" / "fashion-villa-emblem-light.png"
    text_x = 16 * mm
    if logo_path.exists():
        c.drawImage(str(logo_path), 14 * mm, height - 27 * mm, width=22 * mm, height=16.7 * mm, mask="auto")
        text_x = 40 * mm

    c.setFillColor(colors.HexColor("#F4F6F9"))
    c.setFont("Helvetica-Bold", 18)
    c.drawString(text_x, height - 15 * mm, f"{shop.shop_name} — {shop.brand_name}")
    c.setFont("Helvetica", 9)
    c.drawString(text_x, height - 21 * mm, shop.tagline)
    c.drawString(text_x, height - 26.5 * mm, f"{shop.address} | Ph: {shop.phone}")

    # QR code top right
    qr_bytes = generate_order_qr_png_bytes(track_url)
    qr_reader = ImageReader(io.BytesIO(qr_bytes))
    c.setFillColor(colors.white)
    c.rect(width - 40 * mm, height - 31 * mm, 26 * mm, 26 * mm, fill=1, stroke=0)
    c.drawImage(qr_reader, width - 39 * mm, height - 30 * mm, width=24 * mm, height=24 * mm)

    y = height - 45 * mm
    c.setFillColor(colors.HexColor("#111418"))
    c.setFont("Helvetica-Bold", 14)
    c.drawString(16 * mm, y, f"Order Slip & Invoice: {order.order_number}")
    c.setFont("Helvetica", 10)
    c.drawRightString(
        width - 16 * mm,
        y,
        f"Due: {order.due_date.strftime('%d %b %Y')} | Priority: {order.priority}",
    )

    y -= 8 * mm
    c.setStrokeColor(colors.HexColor("#CFD6E0"))
    c.line(16 * mm, y, width - 16 * mm, y)

    # Customer block
    y -= 7 * mm
    c.setFont("Helvetica-Bold", 10)
    c.drawString(16 * mm, y, "Customer Details")
    c.drawString(110 * mm, y, "Order Summary")
    y -= 5 * mm
    c.setFont("Helvetica", 9.5)
    c.drawString(16 * mm, y, f"{order.customer.name} ({order.customer.customer_code})")
    c.drawString(110 * mm, y, f"Order Date: {order.order_date.strftime('%d %b %Y')}")
    y -= 4.5 * mm
    c.drawString(16 * mm, y, f"Mobile: {order.customer.phone}")
    c.drawString(110 * mm, y, f"Status: {order.status}")
    if order.customer.address:
        y -= 4.5 * mm
        c.drawString(16 * mm, y, f"Address: {order.customer.address[:55]}")
    if shop.gst_enabled and shop.gstin:
        c.drawString(110 * mm, y, f"GSTIN: {shop.gstin}")

    # Garments table
    y -= 10 * mm
    c.setFillColor(colors.HexColor("#EEF2F6"))
    c.rect(16 * mm, y - 2 * mm, width - 32 * mm, 7 * mm, fill=1, stroke=0)
    c.setFillColor(colors.HexColor("#111418"))
    c.setFont("Helvetica-Bold", 9)
    c.drawString(18 * mm, y, "Garment Code")
    c.drawString(56 * mm, y, "Garment & Design Notes")
    c.drawString(130 * mm, y, "Stage")
    c.drawRightString(width - 18 * mm, y, "Charge (INR)")

    y -= 7 * mm
    c.setFont("Helvetica", 9)
    for g in order.garments:
        if g.is_archived:
            continue
        c.drawString(18 * mm, y, g.garment_code)
        c.drawString(56 * mm, y, f"{g.title[:36]} ({g.garment_type})")
        c.drawString(130 * mm, y, g.stage.replace("_", " ").title()[:22])
        c.drawRightString(width - 18 * mm, y, f"{g.stitching_charge:,.2f}")
        y -= 4.5 * mm
        if g.design_notes:
            c.setFillColor(colors.HexColor("#5B626E"))
            c.setFont("Helvetica-Oblique", 8)
            c.drawString(56 * mm, y, f"Note: {g.design_notes[:60]}")
            c.setFillColor(colors.HexColor("#111418"))
            c.setFont("Helvetica", 9)
            y -= 4.5 * mm
        y -= 2 * mm

    # Customer-supplied fabric custody
    if order.fabrics:
        y -= 5 * mm
        c.setFont("Helvetica-Bold", 10)
        c.drawString(16 * mm, y, "Customer-Supplied Fabric Custody")
        y -= 5 * mm
        c.setFont("Helvetica", 8.8)
        for f in order.fabrics:
            if f.is_archived:
                continue
            ack = f"Acknowledged by {f.acknowledged_by_name}" if f.customer_acknowledged else "Pending Ack"
            c.drawString(
                18 * mm,
                y,
                f"- {f.color} {f.fabric_type}: {f.meters_received}m received | Used {f.meters_used}m | Returned {f.meters_returned}m | [{ack}]",
            )
            y -= 4.8 * mm

    # Totals & Payments box
    y -= 8 * mm
    c.setStrokeColor(colors.HexColor("#CFD6E0"))
    c.line(16 * mm, y, width - 16 * mm, y)
    y -= 7 * mm

    c.setFont("Helvetica", 9.5)
    c.drawRightString(width - 52 * mm, y, "Subtotal:")
    c.drawRightString(width - 18 * mm, y, f"INR {order.subtotal:,.2f}")
    y -= 5 * mm
    if order.discount_amount > 0:
        c.drawRightString(width - 52 * mm, y, "Discount:")
        c.drawRightString(width - 18 * mm, y, f"- INR {order.discount_amount:,.2f}")
        y -= 5 * mm
    if order.tax_amount > 0:
        c.drawRightString(width - 52 * mm, y, f"GST ({shop.cgst_rate + shop.sgst_rate}%):")
        c.drawRightString(width - 18 * mm, y, f"INR {order.tax_amount:,.2f}")
        y -= 5 * mm

    c.setFont("Helvetica-Bold", 10.5)
    c.drawRightString(width - 52 * mm, y, "Total Amount:")
    c.drawRightString(width - 18 * mm, y, f"INR {order.total_amount:,.2f}")
    y -= 5.5 * mm
    c.setFont("Helvetica", 9.5)
    c.drawRightString(width - 52 * mm, y, "Net Paid:")
    c.drawRightString(width - 18 * mm, y, f"INR {ledger['netPaid']:,.2f}")
    y -= 5.5 * mm
    c.setFont("Helvetica-Bold", 10.5)
    c.setFillColor(colors.HexColor("#A12335"))
    c.drawRightString(width - 52 * mm, y, "Balance Due:")
    c.drawRightString(width - 18 * mm, y, f"INR {ledger['balanceDue']:,.2f}")

    # Footer
    c.setFillColor(colors.HexColor("#5B626E"))
    c.setFont("Helvetica", 8)
    c.drawString(16 * mm, 16 * mm, f"Scan QR code to track live stitching status: {track_url}")
    c.drawRightString(width - 16 * mm, 16 * mm, "Powered by StitchVilla")

    c.showPage()
    c.save()
    buffer.seek(0)
    return buffer.getvalue()
