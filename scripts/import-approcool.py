"""Refresh the CPQ snapshot from the nine named Excel tables (Python 3)."""
import hashlib
import json
import posixpath
import re
from datetime import date, timedelta
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "app/cpq/Approcool-CPQ-Dataset.xlsx"
DEST = ROOT / "lib/platform/approcool-data.json"
NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
REL = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"


def excel_date(value):
    if isinstance(value, str):
        return date.fromisoformat(value[:10]).isoformat()
    return (date(1899, 12, 30) + timedelta(days=int(value))).isoformat()


def read_tables(book):
    def xml(name):
        return ET.fromstring(book.read(name))

    def relations(part):
        folder, name = posixpath.split(part)
        return {
            rel.attrib["Id"]: posixpath.normpath(
                target.lstrip("/") if target.startswith("/") else posixpath.join(folder, target)
            )
            for rel in xml(f"{folder}/_rels/{name}.rels")
            if (target := rel.attrib["Target"])
        }

    def col(address):
        result = 0
        for letter in re.match(r"[A-Z]+", address)[0]:
            result = result * 26 + ord(letter) - 64
        return result

    def cell_value(cell):
        value = cell.findtext(NS + "v")
        kind = cell.get("t")
        if kind == "inlineStr":
            return "".join(t.text or "" for t in cell.iter(NS + "t"))
        if value is None:
            return None
        if kind == "s":
            return strings[int(value)]
        if kind in ("str", "d"):
            return value
        if kind == "e":
            return None
        return float(value)

    strings = []
    if "xl/sharedStrings.xml" in book.namelist():
        strings = ["".join(t.text or "" for t in item.iter(NS + "t"))
                   for item in xml("xl/sharedStrings.xml")]
    paths = relations("xl/workbook.xml")
    result = {}
    for sheet in xml("xl/workbook.xml").iter(NS + "sheet"):
        part = paths[sheet.attrib[REL + "id"]]
        node = xml(part)
        table_parts = list(node.iter(NS + "tablePart"))
        if not table_parts:
            continue
        sheet_links = relations(part)
        cells = {(int(re.search(r"\d+", c.attrib["r"])[0]), col(c.attrib["r"])): cell_value(c)
                 for c in node.iter(NS + "c")}
        for item in table_parts:
            table = xml(sheet_links[item.attrib[REL + "id"]])
            start, end = table.attrib["ref"].split(":")
            first_row, last_row = (int(re.search(r"\d+", ref)[0]) for ref in (start, end))
            last_row -= int(table.get("totalsRowCount", "0"))
            headers = [c.attrib["name"] for c in table.iter(NS + "tableColumn")]
            result[table.attrib["name"]] = [
                {key: cells.get((row, col(start) + i)) for i, key in enumerate(headers)}
                for row in range(first_row + 1, last_row + 1)
            ]
    return result


def main():
    with ZipFile(SOURCE) as book:
        tables = read_tables(book)
    specs = {
        "products": ("ProductCatalog", "Part ID|Revision|Product family|Nominal size|Size unit|Compressor type|Cooling method|Application"),
        "routing": ("ProductionRouting", "Part ID|Revision|Sequence|Work center ID|Operation|Setup h / batch|Run h / unit"),
        "bom": ("BillOfMaterials", "Part ID|Revision|Cost item ID|Qty / unit|Usage unit"),
        "rates": ("CostRates", "Cost item ID|Cost type|Description|Rate basis|Rate (INR)|Effective date"),
        "stock": ("MaterialStock", "Cost item ID|Snapshot date|Unallocated stock|Stock unit|Replenishment days"),
        "capacity": ("WeeklyCapacity", "Week starting|Work center ID|Shift hours|Downtime h"),
        "jobs": ("OpenWork", "Booking ID|Order ID|Week starting|Work center ID|Part ID|Revision|Order qty|Remaining h|Promised dispatch"),
        "signals": ("MarketSignals", "Signal ID|RFQ ID|Observed on|Part ID|Revision|Signal type|Quantity|Price / unit (INR)|Dispatch by|Comparability|Comparison note"),
        "quotes": ("QuoteRegister", "RFQ ID|Quote ID|Quote date|Part ID|Revision|Demo customer|Quantity|Quote / unit (INR)|Est. cost / unit (INR)|Outcome|Outcome reason|Quoted dispatch|Order ID|Actual dispatch|Actual cost / unit (INR)"),
    }
    optional = {"Price / unit (INR)", "Dispatch by", "Outcome reason", "Order ID", "Actual dispatch", "Actual cost / unit (INR)"}
    dates = {"Effective date", "Snapshot date", "Week starting", "Promised dispatch", "Observed on", "Dispatch by", "Quote date", "Quoted dispatch", "Actual dispatch"}
    snapshot = {}
    for key, (table, columns) in specs.items():
        rows = []
        for i, row in enumerate(tables[table], 1):
            if all(value is None for value in row.values()):
                continue
            record = {}
            for column in columns.split("|"):
                value = row[column]
                if value is None and (column not in optional or key == "jobs"):
                    raise ValueError(f"{table} row {i}: missing {column}")
                record[column] = excel_date(value) if column in dates and value is not None else value
            rows.append(record)
        if not rows:
            raise ValueError(f"{table} is empty")
        snapshot[key] = rows

    def index(rows, *fields):
        keys = {tuple(row[k] for k in fields): row for row in rows}
        if len(keys) != len(rows):
            raise ValueError(f"Duplicate key across {', '.join(fields)}")
        return keys

    parts = index(snapshot["products"], "Part ID", "Revision")
    rates = index(snapshot["rates"], "Cost item ID", "Effective date")
    stock = index(snapshot["stock"], "Cost item ID", "Snapshot date")
    calendar = index(snapshot["capacity"], "Week starting", "Work center ID")
    rfqs = index(snapshot["quotes"], "RFQ ID")
    index(snapshot["quotes"], "Quote ID")
    index(snapshot["routing"], "Part ID", "Revision", "Sequence")
    index(snapshot["bom"], "Part ID", "Revision", "Cost item ID")
    index(snapshot["jobs"], "Booking ID")
    index(snapshot["signals"], "Signal ID")
    as_of = max(day for _, day in stock)
    current_rates = {item: rates[item, day] for item, day in sorted(rates) if day <= as_of}
    stock_items = {item: stock[item, day] for item, day in sorted(stock) if day <= as_of}
    for key in ("routing", "bom", "jobs", "signals", "quotes"):
        for row in snapshot[key]:
            if (row["Part ID"], row["Revision"]) not in parts:
                raise ValueError(f"{key}: unknown part or revision {row['Part ID']}")
    for key in ("bom", "routing"):
        if {(row["Part ID"], row["Revision"]) for row in snapshot[key]} != set(parts):
            raise ValueError(f"Missing {key} for a catalog item")
    for row in snapshot["products"]:
        if row["Size unit"] not in ("TR", "HP") or row["Nominal size"] <= 0:
            raise ValueError(f"Unsupported size for {row['Part ID']}")
    for row in snapshot["bom"]:
        item, unit = row["Cost item ID"], row["Usage unit"]
        if current_rates[item]["Rate basis"] != unit or stock_items[item]["Stock unit"] != unit:
            raise ValueError(f"Inconsistent units for {item}")
    for row in snapshot["capacity"] + snapshot["routing"]:
        if current_rates[row["Work center ID"]]["Rate basis"] != "hour":
            raise ValueError(f"Missing hourly rate for {row['Work center ID']}")
    for row in snapshot["jobs"]:
        if (row["Week starting"], row["Work center ID"]) not in calendar:
            raise ValueError(f"Booking {row['Booking ID']} has no capacity row")
    for row in snapshot["signals"]:
        rfq = rfqs[row["RFQ ID"],]
        if (row["Part ID"], row["Revision"]) != (rfq["Part ID"], rfq["Revision"]):
            raise ValueError(f"Signal {row['Signal ID']} has a mismatched part or revision")
    for row in snapshot["quotes"]:
        if row["Outcome"] not in ("Open", "Won", "Lost", "No decision"):
            raise ValueError(f"Unsupported outcome for {row['Quote ID']}")
        if row["Outcome"] == "Won" and not row["Order ID"]:
            raise ValueError(f"Missing order ID for {row['Quote ID']}")
    snapshot["asOf"] = as_of
    payload = json.dumps(snapshot, ensure_ascii=False, sort_keys=True, allow_nan=False)
    snapshot["version"] = hashlib.sha256(payload.encode()).hexdigest()[:12]
    DEST.write_text(json.dumps(snapshot, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(", ".join(f"{len(rows)} {key}" for key, rows in snapshot.items() if isinstance(rows, list)))


if __name__ == "__main__":
    main()
