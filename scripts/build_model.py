"""
Build the Viraam financial model workbook (36-month, three scenarios).

Run:  python scripts/build_model.py
Deps: openpyxl (pip install openpyxl)

The workbook is formula-driven: change the blue inputs on Assumptions and every
downstream sheet recalculates. Values printed to stdout are computed with the
same logic in Python so the written docs and the spreadsheet agree.
"""
from __future__ import annotations

import json
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "model" / "Viraam-Financial-Model.xlsx"
OUT.parent.mkdir(parents=True, exist_ok=True)

# ---------------------------------------------------------------- assumptions
A = {
    "price_monthly": 299,
    "price_annual": 2499,
    "annual_mix": 0.35,
    "payment_fee_pct": 0.0236,
    "infra_per_user": 8,
    "support_per_user": 10,
    "ai_per_user": 0,
    "cac": 700,
    "fixed_monthly": 120000,
    "brand_monthly": 25000,
    "monthly_active_traders": 14_500_000,
    "fno_traders": 8_771_000,
    "journaling_propensity": 0.08,
    "som_share": {"Conservative": 0.0005, "Base": 0.0034, "Optimistic": 0.0082},
}

SCEN = {
    "Conservative": dict(m1_free=300, growth=(0.08, 0.04, 0.02), conversion=0.035, churn=0.09),
    "Base": dict(m1_free=500, growth=(0.12, 0.07, 0.03), conversion=0.045, churn=0.07),
    "Optimistic": dict(m1_free=800, growth=(0.12, 0.08, 0.04), conversion=0.055, churn=0.06),
}


def arpu() -> float:
    return A["price_monthly"] * (1 - A["annual_mix"]) + (A["price_annual"] / 12) * A["annual_mix"]


def gross_profit() -> float:
    revenue = arpu()
    fees = revenue * A["payment_fee_pct"]
    variable = A["infra_per_user"] + A["support_per_user"] + A["ai_per_user"]
    return revenue - fees - variable


def run_scenario(name: str) -> dict:
    s = SCEN[name]
    free = s["m1_free"]
    paid = 0.0
    rows = []
    cum = 0.0
    payback_month = None
    for month in range(1, 37):
        if month > 1:
            g = s["growth"][0] if month <= 12 else s["growth"][1] if month <= 24 else s["growth"][2]
            free = free * (1 + g)
        new_paid = free * s["conversion"]
        churned = paid * s["churn"]
        paid = paid + new_paid - churned
        revenue = paid * arpu()
        fees = revenue * A["payment_fee_pct"]
        infra = paid * A["infra_per_user"]
        support = paid * A["support_per_user"]
        ai = paid * A["ai_per_user"]
        acquisition = new_paid * A["cac"]
        fixed = A["fixed_monthly"] + A["brand_monthly"]
        costs = fees + infra + support + ai + acquisition + fixed
        ebitda = revenue - costs
        cum += ebitda
        if payback_month is None and cum > 0:
            payback_month = month
        rows.append(
            dict(
                month=month,
                free=round(free),
                new_paid=round(new_paid),
                churned=round(churned),
                paid=round(paid),
                revenue=round(revenue),
                costs=round(costs),
                ebitda=round(ebitda),
                cum=round(cum),
            )
        )
    last = rows[-1]
    return {
        "rows": rows,
        "ending_paid": last["paid"],
        "arr": round(last["paid"] * arpu() * 12),
        "cum_ebitda": last["cum"],
        "payback_month": payback_month,
        "year1_paid": rows[11]["paid"],
        "year2_paid": rows[23]["paid"],
    }


# ------------------------------------------------------------------- styling
INK = "1B1A17"
MUTED = "6B675F"
ACCENT = "1F6F5C"
LIGHT = "EEF3F0"
WARN = "F6E7D8"
WHITE = "FFFFFF"

H1 = Font(name="Calibri", size=20, bold=True, color=INK)
H2 = Font(name="Calibri", size=12, bold=True, color=WHITE)
BODY = Font(name="Calibri", size=10, color=INK)
SMALL = Font(name="Calibri", size=9, color=MUTED)
INPUT_FONT = Font(name="Calibri", size=10, color="1F4E79", bold=True)
BOLD = Font(name="Calibri", size=10, bold=True, color=INK)

FILL_H = PatternFill("solid", fgColor=ACCENT)
FILL_L = PatternFill("solid", fgColor=LIGHT)
FILL_IN = PatternFill("solid", fgColor="DDEBF7")
FILL_WARN = PatternFill("solid", fgColor=WARN)

THIN = Side(style="thin", color="D9D5CC")
BOX = Border(bottom=THIN)


def title(ws, text: str, sub: str | None = None):
    ws["A1"] = text
    ws["A1"].font = H1
    if sub:
        ws["A2"] = sub
        ws["A2"].font = SMALL
    ws.sheet_view.showGridLines = False


def header(ws, row: int, labels: list[str], start_col: int = 1):
    for i, label in enumerate(labels):
        c = ws.cell(row=row, column=start_col + i, value=label)
        c.font = H2
        c.fill = FILL_H
        c.alignment = Alignment(vertical="center", wrap_text=True)
    ws.row_dimensions[row].height = 30


wb = Workbook()

# ------------------------------------------------------------------- README
ws = wb.active
ws.title = "README"
title(ws, "Viraam — Financial Model", "36-month freemium model | built 27 Nov 2026 | all figures in INR")
lines = [
    ("What this is", "A formula-driven planning model for a ₹299/month freemium trading-discipline product for Indian retail traders. It is a hypothesis, not a forecast or a valuation."),
    ("How to use", "Change the blue cells on 'Assumptions'. Market sizing, unit economics, all three scenarios and the summary recalculate."),
    ("Scenarios", "Conservative / Base / Optimistic differ only in first-month free signups, signup growth, free-to-paid conversion and monthly churn. Price and cost assumptions are shared."),
    ("Colour key", "Blue cell = input. Green header = table. Light green = calculated block. Orange = warning or a number a reader should challenge."),
    ("Currency", "Indian rupees. GST is a pass-through and is excluded from revenue. Payment fee is 2.36% (2% gateway + 18% GST on the fee)."),
    ("What is deliberately excluded", "Founder salary, income tax, working-capital timing, app-store fees (web-only in year 1), and any broker revenue share. Adding them lowers EBITDA."),
    ("Evidence base", "SEBI FY26 profitability study; NSE Market Pulse Sep-Oct 2026; competitor pricing checked Nov 2026; 20+ public trader discussions. Sources are on the 'Sources' sheet."),
    ("Honesty note", "No user numbers, conversion rates or revenue here are observed. They are explicit assumptions chosen to be challengeable, not impressive."),
]
r = 4
for head, body in lines:
    ws.cell(row=r, column=1, value=head).font = BOLD
    ws.cell(row=r, column=2, value=body).font = BODY
    ws.cell(row=r, column=2).alignment = Alignment(wrap_text=True, vertical="top")
    ws.row_dimensions[r].height = 44
    r += 1
ws.column_dimensions["A"].width = 26
ws.column_dimensions["B"].width = 110

# -------------------------------------------------------------- assumptions
ws = wb.create_sheet("Assumptions")
title(ws, "Assumptions", "Blue cells are inputs. Everything else is calculated.")
header(ws, 4, ["Driver", "Value", "Unit", "Why this number / what would change it"])

rows = [
    ("Price — monthly", A["price_monthly"], "₹ / month", "Anchored below TradeZella Essential (~₹3,285/mo) and at TradeDiary/India journal levels. Test ₹249/₹349."),
    ("Price — annual", A["price_annual"], "₹ / year", "30% discount to monthly; improves cash-flow and reduces churn."),
    ("Annual plan mix", A["annual_mix"], "% of payers", "Assumed 35%. Higher mix lowers effective ARPU but improves retention."),
    ("Payment fee", A["payment_fee_pct"], "% of revenue", "2% gateway + 18% GST on the fee; UPI autopay."),
    ("Infra cost", A["infra_per_user"], "₹ / payer / month", "Static hosting + database + backups at low volume. Falls with scale."),
    ("Support cost", A["support_per_user"], "₹ / payer / month", "Blended email/chat; rises if activation is poor."),
    ("AI cost (phase 2)", A["ai_per_user"], "₹ / payer / month", "Deterministic assistant now costs ₹0. Paid LLM later, capped per user."),
    ("Blended CAC", A["cac"], "₹ / paying user", "Content, creator partnerships and referrals. Paid ads only after payback < 3 months."),
    ("Fixed cost", A["fixed_monthly"], "₹ / month", "One founder + contract designer + tools/legal. Founder salary excluded."),
    ("Brand / community", A["brand_monthly"], "₹ / month", "Newsletter, community events, design assets."),
    ("Monthly active traders (NSE, Aug 2026)", A["monthly_active_traders"], "people", "NSE Market Pulse: ~1.45 crore traded at least once in Aug 2026. TAM population."),
    ("Individual F&O traders (SEBI, FY26)", A["fno_traders"], "people", "SEBI profitability study: 87.71 lakh individual EDS traders."),
    ("Journaling propensity", A["journaling_propensity"], "% of F&O", "Assumption: 8% journal or intend to. Used to size SAM, not willingness to pay."),
]
r = 5
for name, value, unit, note in rows:
    ws.cell(row=r, column=1, value=name).font = BODY
    c = ws.cell(row=r, column=2, value=value)
    c.font = INPUT_FONT
    if isinstance(value, float) and value < 1:
        c.number_format = "0.0%"
        ws.cell(row=r, column=2).fill = FILL_IN
    elif name.startswith("Monthly active"):
        c.number_format = "#,##0"
        c.fill = FILL_IN
    else:
        c.number_format = '₹#,##0'
        c.fill = FILL_IN
    ws.cell(row=r, column=3, value=unit).font = SMALL
    ws.cell(row=r, column=4, value=note).font = SMALL
    ws.cell(row=r, column=4).alignment = Alignment(wrap_text=True, vertical="top")
    ws.row_dimensions[r].height = 34
    r += 1

# calculated
calc_start = r + 1
ws.cell(row=calc_start, column=1, value="Calculated").font = BOLD
calc = [
    ("Effective monthly ARPU", "=B5*(1-B7)+(B6/12)*B7", '₹#,##0.00'),
    ("Gross profit / payer / month", "=B{0}-B{0}*B8-B9-B10-B11".format(calc_start + 1), '₹#,##0.00'),
    ("Gross margin", "=B{0}/B{0}".format(calc_start + 1), "0.0%"),
    ("CAC payback", "=B12/B{0}".format(calc_start + 2), "0.0 \"months\""),
    ("LTV (gross profit / churn)", "=B{0}/0.07".format(calc_start + 2), '₹#,##0'),
    ("LTV : CAC", "=B{0}/B13".format(calc_start + 4), "0.0\"x\""),
]
for i, (name, formula, fmt) in enumerate(calc):
    row = calc_start + 1 + i
    ws.cell(row=row, column=1, value=name).font = BODY
    c = ws.cell(row=row, column=2, value=formula)
    c.number_format = fmt
    c.font = BOLD
    c.fill = FILL_L

# ARPU cell is B{calc_start+1}; gross profit row references it. Fix formulas explicitly.
arpu_row = calc_start + 1
gp_row = calc_start + 2
ws.cell(row=gp_row, column=2).value = f"=B{arpu_row}-B{arpu_row}*B8-B9-B10-B11"
gm_row = calc_start + 3
ws.cell(row=gm_row, column=2).value = f"=B{gp_row}/B{arpu_row}"
pay_row = calc_start + 4
ws.cell(row=pay_row, column=2).value = f"=B13/B{gp_row}"
ltv_row = calc_start + 5
ws.cell(row=ltv_row, column=2).value = f"=B{gp_row}/0.07"
ratio_row = calc_start + 6
ws.cell(row=ratio_row, column=2).value = f"=B{ltv_row}/B13"

ws.column_dimensions["A"].width = 44
ws.column_dimensions["B"].width = 16
ws.column_dimensions["C"].width = 18
ws.column_dimensions["D"].width = 78

# ------------------------------------------------------------- market sizing
ws = wb.create_sheet("Market_Sizing")
title(ws, "Market sizing — bottom-up", "Populations are sourced; journaling propensity and year-3 share are explicit assumptions.")
header(ws, 4, ["Line", "Conservative", "Base", "Optimistic", "Formula / note"])
size_rows = [
    ("TAM population — monthly active traders (NSE, Aug 2026)", A["monthly_active_traders"], A["monthly_active_traders"], A["monthly_active_traders"], "Sourced. Traded at least once in the month, all segments."),
    ("SAM population — individual F&O traders (SEBI FY26)", A["fno_traders"], A["fno_traders"], A["fno_traders"], "Sourced. 87.71 lakh individual EDS traders."),
    ("Journaling propensity", A["journaling_propensity"], A["journaling_propensity"], A["journaling_propensity"], "Assumption: 8% keep or want a journal. Identical across cases."),
    ("SAM — traders with a journaling problem", None, None, None, "= row2 × row3"),
    ("Obtainable share by year 3", A["som_share"]["Conservative"], A["som_share"]["Base"], A["som_share"]["Optimistic"], "Assumption. The number to argue about."),
    ("SOM — paying users, year 3", None, None, None, "= row4 × row5"),
    ("Effective ARPU", None, None, None, "Link to Assumptions"),
    ("Year-3 ARR", None, None, None, "= row6 × row7 × 12"),
]
r = 5
for i, (name, c1, c2, c3, note) in enumerate(size_rows):
    ws.cell(row=r, column=1, value=name).font = BODY
    for j, val in enumerate([c1, c2, c3], start=2):
        c = ws.cell(row=r, column=j)
        if val is not None:
            c.value = val
            if isinstance(val, float) and val < 1:
                c.number_format = "0.00%"
            else:
                c.number_format = "#,##0"
            c.fill = FILL_IN
            c.font = INPUT_FONT
    ws.cell(row=r, column=5, value=note).font = SMALL
    ws.cell(row=r, column=5).alignment = Alignment(wrap_text=True)
    r += 1

for col in ("B", "C", "D"):
    ws[f"{col}7"] = f"={col}6*{col}5"
    ws[f"{col}9"] = f"={col}8*{col}7"
    ws[f"{col}10"] = f"=Assumptions!$B${arpu_row}"
    ws[f"{col}11"] = f"={col}9*{col}10*12"
    for rr in (7, 9):
        ws[f"{col}{rr}"].number_format = "#,##0"
    ws[f"{col}10"].number_format = '₹#,##0'
    ws[f"{col}11"].number_format = '₹#,##0'
    for rr in (7, 9, 10, 11):
        ws[f"{col}{rr}"].fill = FILL_L
        ws[f"{col}{rr}"].font = BOLD

ws.cell(row=13, column=1, value="Theoretical revenue TAM").font = BOLD
ws.cell(row=13, column=2, value="=B5*B10*12").number_format = '₹#,##0'
ws.cell(row=13, column=5, value="All 1.45 crore monthly actives paying ₹299/mo. Not a real market; shown only to expose how meaningless top-down TAM is here.").font = SMALL
ws.cell(row=14, column=1, value="SAM revenue at 100% paid").font = BOLD
ws.cell(row=14, column=2, value="=B7*B10*12").number_format = '₹#,##0'
ws.cell(row=14, column=5, value="Journaling population × ARPU. Still not obtainable; the gap to SOM is the honest part.").font = SMALL
ws.cell(row=15, column=1, value="SOM as % of SAM population").font = BOLD
ws.cell(row=15, column=2, value="=B9/B7").number_format = "0.00%"
ws.cell(row=15, column=3, value="=C9/C7").number_format = "0.00%"
ws.cell(row=15, column=4, value="=D9/D7").number_format = "0.00%"
ws.cell(row=15, column=5, value="This is the share of journaling F&O traders the plan assumes we win in 36 months.").font = SMALL

ws.column_dimensions["A"].width = 44
for col in ("B", "C", "D"):
    ws.column_dimensions[col].width = 16
ws.column_dimensions["E"].width = 66

# ------------------------------------------------------------ unit economics
ws = wb.create_sheet("Unit_Economics")
title(ws, "Unit economics at ₹299 / month", "Every line is a formula off Assumptions except the churn sensitivity table.")
header(ws, 4, ["Line", "Value", "Note"])
ue = [
    ("Monthly price", "=Assumptions!B5", '₹#,##0', "Hypothesis, not tested at scale."),
    ("Annual price", "=Assumptions!B6", '₹#,##0', "₹2,499/yr = ₹208/mo effective."),
    ("Effective ARPU", f"=Assumptions!B{arpu_row}", '₹#,##0.00', "Blended across annual mix."),
    ("Payment fee", "=B7*Assumptions!B8", '₹#,##0.00', "2.36% of revenue."),
    ("Infra", "=Assumptions!B9", '₹#,##0.00', ""),
    ("Support", "=Assumptions!B10", '₹#,##0.00', ""),
    ("AI (phase 2)", "=Assumptions!B11", '₹#,##0.00', "Zero in the deterministic build."),
    ("Gross profit", "=B7-B8-B9-B10-B11", '₹#,##0.00', "Before acquisition and fixed costs."),
    ("Gross margin", "=B12/B7", "0.0%", ""),
    ("Blended CAC", "=Assumptions!B12", '₹#,##0', "Assumption."),
    ("CAC payback", "=B14/B12", '0.0 "months"', "Target < 3 months."),
    ("Monthly churn", 0.07, "0.0%", "Assumption. Consumer SaaS in India often runs 8–12%."),
    ("LTV", "=B12/B16", '₹#,##0', "Gross profit / churn. No expansion revenue."),
    ("LTV : CAC", "=B17/B14", '0.0"x"', "Target > 3x."),
    ("Payback + 20% buffer", "=B15*1.2", '0.0 "months"', "Buffer for CAC inflation."),
]
r = 5
for name, val, fmt, note in ue:
    ws.cell(row=r, column=1, value=name).font = BODY
    c = ws.cell(row=r, column=2, value=val)
    c.number_format = fmt
    c.font = BOLD
    if isinstance(val, float):
        c.fill = FILL_IN
        c.font = INPUT_FONT
    ws.cell(row=r, column=3, value=note).font = SMALL
    r += 1

# churn sensitivity
start = r + 2
ws.cell(row=start, column=1, value="LTV sensitivity to churn").font = BOLD
header(ws, start + 1, ["Monthly churn", "LTV", "LTV : CAC", "Verdict"], start_col=1)
for i, churn in enumerate([0.04, 0.06, 0.07, 0.09, 0.12]):
    rr = start + 2 + i
    ws.cell(row=rr, column=1, value=churn).number_format = "0.0%"
    ws.cell(row=rr, column=2, value=f"=$B$12/A{rr}").number_format = '₹#,##0'
    ws.cell(row=rr, column=3, value=f"=B{rr}/$B$14").number_format = '0.0"x"'
    ws.cell(row=rr, column=4, value=f'=IF(C{rr}>=3,"Healthy","Fix retention before scaling")').font = SMALL

ws.column_dimensions["A"].width = 30
ws.column_dimensions["B"].width = 16
ws.column_dimensions["C"].width = 54
ws.column_dimensions["D"].width = 34

# ---------------------------------------------------------------- scenarios
ws = wb.create_sheet("Scenarios")
title(ws, "Three scenarios", "Same price and costs. Only signup volume, growth, conversion and churn change.")
header(ws, 4, ["Driver", "Conservative", "Base", "Optimistic", "Note"])
srows = [
    ("Month-1 free signups", "m1_free", "#,##0", "Seed community + creator launch."),
    ("Growth, months 1–12", "growth0", "0.0%", "Month-over-month free signup growth."),
    ("Growth, months 13–24", "growth1", "0.0%", ""),
    ("Growth, months 25–36", "growth2", "0.0%", ""),
    ("Free → paid conversion", "conversion", "0.0%", "Of new free signups in the month."),
    ("Monthly churn", "churn", "0.0%", "Of opening paid base."),
]
r = 5
for name, key, fmt, note in srows:
    ws.cell(row=r, column=1, value=name).font = BODY
    for j, scen in enumerate(["Conservative", "Base", "Optimistic"], start=2):
        val = SCEN[scen]["growth"][int(key[-1])] if key.startswith("growth") else SCEN[scen][key]
        c = ws.cell(row=r, column=j, value=val)
        c.number_format = fmt
        c.fill = FILL_IN
        c.font = INPUT_FONT
    ws.cell(row=r, column=5, value=note).font = SMALL
    r += 1

blocks = {}
for b, scen in enumerate(["Conservative", "Base", "Optimistic"]):
    start = 12 + b * 42
    blocks[scen] = start
    ws.cell(row=start, column=1, value=f"{scen} — 36-month model").font = Font(size=11, bold=True, color=ACCENT)
    header(ws, start + 1, ["Month", "Free signups", "New payers", "Churned", "Paying", "Revenue", "Costs", "EBITDA", "Cumulative EBITDA"])
    for m in range(1, 37):
        row = start + 1 + m
        if m == 1:
            ws.cell(row=row, column=2, value=f"={get_column_letter(b + 2)}$5")
        else:
            gcol = get_column_letter(b + 2)
            grow = f"{gcol}$6" if m <= 12 else f"{gcol}$7" if m <= 24 else f"{gcol}$8"
            ws.cell(row=row, column=2, value=f"=B{row-1}*(1+{grow})")
        ws.cell(row=row, column=3, value=f"=B{row}*{get_column_letter(b + 2)}$9")
        ws.cell(row=row, column=4, value=f"=E{row-1}*{get_column_letter(b + 2)}$10" if m > 1 else 0)
        ws.cell(row=row, column=5, value=f"=E{row-1}+C{row}-D{row}" if m > 1 else "=C1")
        # first month E has no prior row; set explicitly after loop below
        ws.cell(row=row, column=6, value=f"=E{row}*Assumptions!$B${arpu_row}")
        ws.cell(row=row, column=7, value=(
            f"=F{row}*Assumptions!$B$8+E{row}*(Assumptions!$B$9+Assumptions!$B$10+Assumptions!$B$11)"
            f"+C{row}*Assumptions!$B$12+Assumptions!$B$13+Assumptions!$B$14"
        ))
        ws.cell(row=row, column=8, value=f"=F{row}-G{row}")
        ws.cell(row=row, column=9, value=f"=H{row}" if m == 1 else f"=I{row-1}+H{row}")
        for col in (2, 3, 4, 5):
            ws.cell(row=row, column=col).number_format = "#,##0"
        for col in (6, 7, 8, 9):
            ws.cell(row=row, column=col).number_format = '₹#,##0'
        ws.cell(row=row, column=1, value=m)

# fix first paid row for each block
for scen, start in blocks.items():
    ws.cell(row=start + 2, column=5, value=f"=C{start + 2}")

# summary
summ = 170
ws.cell(row=summ, column=1, value="Summary").font = Font(size=14, bold=True, color=INK)
header(ws, summ + 1, ["Metric", "Conservative", "Base", "Optimistic"])
for j, scen in enumerate(["Conservative", "Base", "Optimistic"], start=2):
    start = blocks[scen]
    ws.cell(row=summ + 2, column=j, value=f"=E{start + 36}").number_format = "#,##0"
    ws.cell(row=summ + 3, column=j, value=f"=F{start + 36}*12").number_format = '₹#,##0'
    ws.cell(row=summ + 4, column=j, value=f"=I{start + 36}").number_format = '₹#,##0'
    ws.cell(row=summ + 5, column=j, value=f"=E{start + 12}").number_format = "#,##0"
ws.cell(row=summ + 2, column=1, value="Paying users, month 36").font = BODY
ws.cell(row=summ + 3, column=1, value="Exit ARR, month 36").font = BODY
ws.cell(row=summ + 4, column=1, value="Cumulative EBITDA, 36 months").font = BODY
ws.cell(row=summ + 5, column=1, value="Paying users, month 12").font = BODY

ws.freeze_panes = "A13"
ws.column_dimensions["A"].width = 12
for col in "BCDEFGHI":
    ws.column_dimensions[col].width = 15

# ------------------------------------------------------------------ sources
ws = wb.create_sheet("Sources")
title(ws, "Sources", "Accessed 27 November 2026 unless stated.")
header(ws, 4, ["#", "Source", "URL / reference", "Used for"])
src = [
    ("SEBI — Profit & loss of individual traders in EDS, FY25–FY26", "sebi.gov.in (report PDF saved in research/raw)", "87.71 lakh traders; 87.7% loss-makers; ₹91,685 crore net loss; ₹1.17 lakh average loss; options 92% of losses."),
    ("SEBI — Behaviour of individual traders, FY25–FY26", "sebi.gov.in (report PDF saved in research/raw)", "90–92% persistence of losses; 86–89% of exits followed a loss quarter; capital-band loss incidence."),
    ("NSE — Market Pulse, September 2026", "nseindia.com Market Pulse archive", "13.52 crore unique registered investors; 1.45 crore traded in Aug 2026; 19 lakh F&O-only + 15.1 lakh both."),
    ("NSE — Report 1C, October 2026", "nseindia.com/all-reports", "4.67 crore active clients (trailing 12 months)."),
    ("NSE — Q2/H1 FY27 investor presentation", "nsearchives.nseindia.com", "13.7 crore unique registered investors at 30 Sep 2026."),
    ("TradeZella pricing", "tradezella.com/pricing", "$35/$59/$99 per month; no free plan."),
    ("TradesViz pricing", "tradesviz.com/pricing", "Free Basic (stocks only); $19.99/$29.99 monthly."),
    ("Edgewonk pricing", "edgewonk.com/pricing", "$35/month or $197/year."),
    ("Tradervue pricing", "tradervue.com/pricing", "$29.95/month Silver."),
    ("Public trader discussions (20+)", "see docs/RESEARCH.md", "Problem validation, objections, language, willingness-to-pay signals."),
]
r = 5
for i, (name, url, use) in enumerate(src, start=1):
    ws.cell(row=r, column=1, value=i).font = SMALL
    ws.cell(row=r, column=2, value=name).font = BODY
    ws.cell(row=r, column=3, value=url).font = SMALL
    ws.cell(row=r, column=4, value=use).font = SMALL
    ws.cell(row=r, column=4).alignment = Alignment(wrap_text=True, vertical="top")
    ws.row_dimensions[r].height = 38
    r += 1
ws.column_dimensions["A"].width = 5
ws.column_dimensions["B"].width = 44
ws.column_dimensions["C"].width = 44
ws.column_dimensions["D"].width = 72

wb.calculation.fullCalcOnLoad = True
wb.save(OUT)

results = {name: run_scenario(name) for name in SCEN}
print(f"Saved {OUT}")
print(json.dumps({
    "arpu": round(arpu(), 2),
    "gross_profit": round(gross_profit(), 2),
    "gross_margin_pct": round(gross_profit() / arpu() * 100, 1),
    "cac_payback_months": round(A["cac"] / gross_profit(), 2),
    "ltv": round(gross_profit() / 0.07),
    "ltv_cac": round((gross_profit() / 0.07) / A["cac"], 1),
    "sam_population": int(A["fno_traders"] * A["journaling_propensity"]),
    "som_users": {k: int(A["fno_traders"] * A["journaling_propensity"] * v) for k, v in A["som_share"].items()},
    "scenarios": {k: {kk: vv for kk, vv in v.items() if kk != "rows"} for k, v in results.items()},
}, indent=2))
