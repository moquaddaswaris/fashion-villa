import csv
import io
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill
from app.core.constants import compute_ledger_summary


def generate_orders_xlsx(orders: list) -> bytes:
    wb = Workbook()
    ws = wb.active
    ws.title = "StitchVilla Orders"

    headers = [
        "Order Number",
        "Order Date",
        "Due Date",
        "Customer Name",
        "Phone",
        "Garments",
        "Priority",
        "Status",
        "Subtotal",
        "Discount",
        "Tax",
        "Total Amount",
        "Net Paid",
        "Balance Due",
    ]
    ws.append(headers)

    header_fill = PatternFill(start_color="1F1B18", end_color="1F1B18", fill_type="solid")
    header_font = Font(color="FAF7F2", bold=True)
    for cell in ws[1]:
        cell.fill = header_fill
        cell.font = header_font

    for o in orders:
        ledger = compute_ledger_summary(o.total_amount, o.payments)
        ws.append(
            [
                o.order_number,
                o.order_date.strftime("%Y-%m-%d"),
                o.due_date.strftime("%Y-%m-%d"),
                o.customer.name,
                o.customer.phone,
                len([g for g in o.garments if not g.is_archived]),
                o.priority,
                o.status,
                o.subtotal,
                o.discount_amount,
                o.tax_amount,
                o.total_amount,
                ledger["netPaid"],
                ledger["balanceDue"],
            ]
        )

    for col in ws.columns:
        max_len = max(len(str(c.value or "")) for c in col)
        ws.column_dimensions[col[0].column_letter].width = min(max_len + 4, 32)

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return buf.getvalue()


def generate_orders_csv(orders: list) -> str:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "Order Number",
            "Order Date",
            "Due Date",
            "Customer Name",
            "Phone",
            "Garments",
            "Status",
            "Total Amount",
            "Net Paid",
            "Balance Due",
        ]
    )
    for o in orders:
        ledger = compute_ledger_summary(o.total_amount, o.payments)
        writer.writerow(
            [
                o.order_number,
                o.order_date.strftime("%Y-%m-%d"),
                o.due_date.strftime("%Y-%m-%d"),
                o.customer.name,
                o.customer.phone,
                len([g for g in o.garments if not g.is_archived]),
                o.status,
                o.total_amount,
                ledger["netPaid"],
                ledger["balanceDue"],
            ]
        )
    return buf.getvalue()
