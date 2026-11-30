/**
 * ibExcelExport.js — Investment-banking style, formula-driven Excel model.
 *
 * Built in the browser with ExcelJS so it works without the backend.
 * Conventions (standard sell-side model formatting):
 *   Blue text on cream fill = hard-coded input / reported figure
 *   Black text               = formula on the same sheet
 *   Green text               = formula linking to another sheet
 */

import { INDUSTRY_BENCHMARKS } from '../utils/benchmarks';
import { SECTOR_COMPANIES, COMPARISON_RATIOS } from '../data/sectorData';

/* ── Palette ─────────────────────────────────────────────────── */
const C = {
  navy: 'FF0B1F3A',
  navy2: 'FF1F3864',
  gold: 'FFC89D1F',
  band: 'FFDCE6F1',
  bandText: 'FF1F3864',
  zebra: 'FFF7F9FC',
  inputFill: 'FFFFF8E1',
  input: 'FF0000FF',
  link: 'FF00803C',
  black: 'FF000000',
  grey: 'FF595959',
  lightGrey: 'FFBFBFBF',
  border: 'FFD9D9D9',
  white: 'FFFFFFFF',
  greenFill: 'FFC6EFCE', greenText: 'FF006100',
  amberFill: 'FFFFEB9C', amberText: 'FF9C5700',
  redFill: 'FFFFC7CE', redText: 'FF9C0006',
  naFill: 'FFEDEDED', naText: 'FF7F7F7F',
};

const FMT = {
  num: '#,##0.0_);(#,##0.0);"–"_)',
  int: '#,##0_);(#,##0);"–"_)',
  pct: '0.0%_);(0.0%);"–"_)',
  mult: '0.00"x"_);(0.00"x");"–"_)',
  days: '0" d"_);(0" d");"–"_)',
  score: '0.00_);(0.00);"–"_)',
  eps: '0.00_);(0.00);"–"_)',
  price: '#,##0.00_);(#,##0.00);"–"_)',
};

const FONT = 'Calibri';

/* ── Industry model defaults ─────────────────────────────────── */
const DCF_GROWTH = {
  tech: [0.18, 0.16, 0.14, 0.12, 0.10],
  saas: [0.22, 0.19, 0.16, 0.13, 0.11],
  healthcare: [0.10, 0.09, 0.08, 0.07, 0.06],
  finance: [0.09, 0.08, 0.07, 0.06, 0.05],
  retail: [0.08, 0.07, 0.06, 0.05, 0.05],
  manufacturing: [0.08, 0.07, 0.06, 0.05, 0.05],
  services: [0.10, 0.09, 0.08, 0.07, 0.06],
  general: [0.10, 0.08, 0.07, 0.06, 0.05],
};
const DCF_TARGET_MARGIN = {
  tech: 0.30, saas: 0.28, healthcare: 0.24, finance: 0.35, retail: 0.09,
  manufacturing: 0.17, services: 0.20, general: 0.22,
};

/* ── Ratio catalogue ─────────────────────────────────────────── */
const RATIO_DEFS = [
  ['LIQUIDITY', 'currentRatio', 'Current Ratio', 'x', 'Current Assets ÷ Current Liabilities', 'Ability to cover short-term obligations with current assets.'],
  ['LIQUIDITY', 'quickRatio', 'Quick Ratio', 'x', '(Current Assets − Inventory) ÷ Current Liabilities', 'Acid-test liquidity excluding inventory.'],
  ['LIQUIDITY', 'cashRatio', 'Cash Ratio', 'x', 'Cash ÷ Current Liabilities', 'Strictest liquidity test — cash only.'],
  ['PROFITABILITY', 'grossMargin', 'Gross Margin', '%', 'Gross Profit ÷ Revenue', 'Revenue retained after direct costs; pricing power.'],
  ['PROFITABILITY', 'operatingMargin', 'Operating (EBIT) Margin', '%', '(Gross Profit − OpEx) ÷ Revenue', 'Core operating profitability before interest & tax.'],
  ['PROFITABILITY', 'ebitdaMargin', 'EBITDA Margin', '%', '(EBIT + D&A) ÷ Revenue', 'Cash-proxy operating margin used in EV multiples.'],
  ['PROFITABILITY', 'netMargin', 'Net Margin', '%', 'Net Profit ÷ Revenue', 'Bottom-line profitability after all costs.'],
  ['RETURNS', 'roe', 'Return on Equity', '%', 'Net Profit ÷ Equity', 'Return generated on shareholders\u2019 capital.'],
  ['RETURNS', 'roa', 'Return on Assets', '%', 'Net Profit ÷ Total Assets', 'Profit generated per unit of assets.'],
  ['RETURNS', 'roic', 'ROIC', '%', 'EBIT × (1 − t) ÷ (Equity + Net Debt)', 'Value creation if above cost of capital (WACC).'],
  ['EFFICIENCY', 'assetTurnover', 'Asset Turnover', 'x', 'Revenue ÷ Total Assets', 'Revenue generated per unit of total assets.'],
  ['EFFICIENCY', 'fixedAssetTurnover', 'Fixed Asset Turnover', 'x', 'Revenue ÷ (Total Assets − Current Assets)', 'Productivity of the long-term asset base.'],
  ['EFFICIENCY', 'receivablesDays', 'Receivable Days (DSO)', 'days', 'Receivables ÷ Revenue × 365', 'Average days to collect from customers.'],
  ['EFFICIENCY', 'inventoryDays', 'Inventory Days (DIO)', 'days', 'Inventory ÷ COGS × 365', 'Average days inventory is held.'],
  ['EFFICIENCY', 'daysPayableOutstanding', 'Payable Days (DPO)', 'days', 'Accounts Payable ÷ COGS × 365', 'Average days taken to pay suppliers.'],
  ['EFFICIENCY', 'cashConversionCycle', 'Cash Conversion Cycle', 'days', 'DSO + DIO − DPO', 'Days cash is tied up in working capital.'],
  ['LEVERAGE & SOLVENCY', 'debtToEquity', 'Debt / Equity', 'x', 'Total Debt ÷ Equity', 'Balance-sheet leverage.'],
  ['LEVERAGE & SOLVENCY', 'debtToCapital', 'Debt / Capital', '%', 'Debt ÷ (Debt + Equity)', 'Share of debt in the capital structure.'],
  ['LEVERAGE & SOLVENCY', 'netDebtToEbitda', 'Net Debt / EBITDA', 'x', '(Debt − Cash) ÷ EBITDA', 'Key credit / leveraged-finance metric.'],
  ['LEVERAGE & SOLVENCY', 'interestCoverage', 'Interest Coverage', 'x', 'EBIT ÷ Interest Expense', 'Headroom to service interest from operations.'],
  ['LEVERAGE & SOLVENCY', 'equityMultiplier', 'Equity Multiplier', 'x', 'Total Assets ÷ Equity', 'DuPont leverage component.'],
  ['QUALITY & DISTRESS', 'cfoToNetIncome', 'CFO / Net Income', 'x', 'Operating Cash Flow ÷ Net Profit', 'Earnings quality — profit backed by cash.'],
  ['QUALITY & DISTRESS', 'altmanZ', 'Altman Z\u2033-Score', 'score', '6.56·X1 + 3.26·X2 + 6.72·X3 + 1.05·X4', '>2.6 safe · 1.1–2.6 grey zone · <1.1 distress.'],
];

const INPUT_FIELDS = [
  ['BALANCE SHEET', 'currentAssets', 'Current Assets'],
  ['BALANCE SHEET', 'cash', 'Cash & Equivalents'],
  ['BALANCE SHEET', 'receivables', 'Accounts Receivable'],
  ['BALANCE SHEET', 'inventory', 'Inventory'],
  ['BALANCE SHEET', 'totalAssets', 'Total Assets'],
  ['BALANCE SHEET', 'currentLiabilities', 'Current Liabilities'],
  ['BALANCE SHEET', 'accountsPayable', 'Accounts Payable'],
  ['BALANCE SHEET', 'totalDebt', 'Total Debt'],
  ['BALANCE SHEET', 'equity', 'Shareholders\u2019 Equity'],
  ['INCOME STATEMENT', 'revenue', 'Revenue'],
  ['INCOME STATEMENT', 'cogs', 'Cost of Goods Sold'],
  ['INCOME STATEMENT', 'grossProfit', 'Gross Profit'],
  ['INCOME STATEMENT', 'operatingExpenses', 'Operating Expenses'],
  ['INCOME STATEMENT', 'da', 'Depreciation & Amortisation'],
  ['INCOME STATEMENT', 'interestExpense', 'Interest Expense'],
  ['INCOME STATEMENT', 'netProfit', 'Net Profit'],
  ['CASH FLOW', 'operatingCashFlow', 'Operating Cash Flow'],
];

/* ── Small helpers ───────────────────────────────────────────── */
const num = (v) => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

function colL(n) {
  let s = '';
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

const solid = (argb) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });
const thin = (argb = C.border) => ({ style: 'thin', color: { argb } });
const gridBorder = { top: thin(), left: thin(), bottom: thin(), right: thin() };

function sheetRef(name) {
  return /[^A-Za-z0-9_]/.test(name) ? `'${name}'` : name;
}

function pickUnits(inputs, currency) {
  const scale = Math.max(
    Math.abs(num(inputs?.revenue) || 0),
    Math.abs(num(inputs?.totalAssets) || 0),
  );
  if (String(currency).toUpperCase() === 'INR' && scale >= 1e8) return { div: 1e7, label: 'Crores' };
  if (scale >= 1e9) return { div: 1e6, label: 'Millions' };
  if (scale >= 1e6) return { div: 1e3, label: 'Thousands' };
  return { div: 1, label: 'Units' };
}

/* ── Cell writer ─────────────────────────────────────────────── */
// kind: 'input' | 'calc' | 'link' | 'label' | 'text'
function put(ws, r, c, value, opts = {}) {
  const cell = ws.getCell(r, c);
  if (value && typeof value === 'object' && 'f' in value) {
    cell.value = { formula: value.f };
  } else if (value !== undefined) {
    cell.value = value;
  }
  const kind = opts.kind || 'text';
  const color = opts.color
    || (kind === 'input' ? C.input : kind === 'link' ? C.link : C.black);
  cell.font = {
    name: FONT,
    size: opts.size || 10,
    bold: !!opts.bold,
    italic: !!opts.italic,
    color: { argb: color },
  };
  if (opts.fill) cell.fill = solid(opts.fill);
  else if (kind === 'input') cell.fill = solid(C.inputFill);
  if (opts.numFmt) cell.numFmt = opts.numFmt;
  cell.alignment = {
    vertical: 'middle',
    horizontal: opts.align || (typeof value === 'string' ? 'left' : 'right'),
    indent: opts.indent || 0,
    wrapText: !!opts.wrap,
  };
  cell.border = opts.border || gridBorder;
  if (opts.note) cell.note = opts.note;
  return cell;
}

function sheetHeader(ws, title, subtitle, lastCol) {
  ws.mergeCells(1, 1, 1, lastCol);
  ws.mergeCells(2, 1, 2, lastCol);
  ws.mergeCells(3, 1, 3, lastCol);
  const t = ws.getCell(1, 1);
  t.value = title;
  t.font = { name: FONT, size: 16, bold: true, color: { argb: C.white } };
  t.fill = solid(C.navy);
  t.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  const s = ws.getCell(2, 1);
  s.value = subtitle;
  s.font = { name: FONT, size: 10, color: { argb: 'FFD6DCE4' } };
  s.fill = solid(C.navy2);
  s.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getCell(3, 1).fill = solid(C.gold);
  ws.getRow(1).height = 30;
  ws.getRow(2).height = 18;
  ws.getRow(3).height = 4;
}

function tableHeader(ws, r, labels, startCol = 1) {
  labels.forEach((lbl, i) => {
    put(ws, r, startCol + i, lbl, {
      bold: true, color: C.white, fill: C.navy, align: i === 0 ? 'left' : 'center',
      border: { top: thin(C.navy), left: thin(C.navy), bottom: thin(C.gold), right: thin(C.navy) },
    });
  });
  ws.getRow(r).height = 20;
}

function band(ws, r, label, fromCol, toCol) {
  for (let c = fromCol; c <= toCol; c += 1) {
    put(ws, r, c, c === fromCol ? label : null, {
      bold: true, color: C.bandText, fill: C.band, align: 'left',
      border: { top: thin(C.navy2), bottom: thin(C.border), left: thin(C.border), right: thin(C.border) },
    });
  }
}

function setView(ws, xSplit, ySplit) {
  ws.views = [{ state: 'frozen', xSplit, ySplit, showGridLines: false, zoomScale: 90 }];
  ws.pageSetup = { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 };
}

const statusRules = (ref) => ([
  { type: 'containsText', operator: 'containsText', text: 'Healthy', style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: C.greenFill } }, font: { color: { argb: C.greenText }, bold: true } } },
  { type: 'containsText', operator: 'containsText', text: 'Borderline', style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: C.amberFill } }, font: { color: { argb: C.amberText }, bold: true } } },
  { type: 'containsText', operator: 'containsText', text: 'Critical', style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: C.redFill } }, font: { color: { argb: C.redText }, bold: true } } },
  { type: 'containsText', operator: 'containsText', text: 'N/A', style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: C.naFill } }, font: { color: { argb: C.naText } } } },
].map((rule) => ({ ref, rule })));

function addStatusFormatting(ws, ref) {
  ws.addConditionalFormatting({ ref, rules: statusRules(ref).map((x) => x.rule) });
}

function addSignFormatting(ws, ref, topLeft) {
  ws.addConditionalFormatting({
    ref,
    rules: [
      { type: 'expression', formulae: [`AND(ISNUMBER(${topLeft}),${topLeft}<0)`], style: { font: { color: { argb: C.redText }, bold: true } } },
      { type: 'expression', formulae: [`AND(ISNUMBER(${topLeft}),${topLeft}>0)`], style: { font: { color: { argb: C.greenText }, bold: true } } },
    ],
  });
}

/* ════════════════════════════════════════════════════════════════
 * Workbook builder
 * ════════════════════════════════════════════════════════════════ */
export async function buildIbWorkbook({
  companyContext = {}, industry = 'general', inputs = {}, historical = {}, aiInsights = null,
}) {
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Valoreva';
  wb.created = new Date();
  wb.calcProperties = { fullCalcOnLoad: true };

  const co = companyContext.name || 'Company';
  const ticker = companyContext.ticker || '';
  const curr = companyContext.currency || 'USD';
  const ind = INDUSTRY_BENCHMARKS[industry] ? industry : 'general';
  const indLabel = INDUSTRY_BENCHMARKS[ind]?.label || 'General';
  const today = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const units = pickUnits(inputs, curr);
  const unitTag = `${curr} ${units.label}`;
  const subtitle = `${co}${ticker ? ` (${ticker})` : ''}  |  Sector: ${indLabel}  |  ${unitTag}  |  As of ${today}`;
  const md = companyContext.marketData || {};
  const price = num(md.currentPrice);
  const shares = num(md.sharesOutstanding)
    || (num(md.marketCap) && price ? num(md.marketCap) / price : null);

  const SN = {
    cover: 'Cover', inputs: 'Inputs', ratios: 'Ratio Dashboard', is: 'Income Statement',
    bs: 'Balance Sheet', cf: 'Cash Flow', dcf: 'DCF', peers: 'Peer Comps', ai: 'AI Insights',
  };

  // Sheet order matters for the tab bar, so create them all first.
  const wsCover = wb.addWorksheet(SN.cover, { properties: { tabColor: { argb: C.gold } } });
  const wsIn = wb.addWorksheet(SN.inputs, { properties: { tabColor: { argb: 'FF0000FF' } } });
  const wsR = wb.addWorksheet(SN.ratios, { properties: { tabColor: { argb: 'FF00B050' } } });
  const wsIS = wb.addWorksheet(SN.is, { properties: { tabColor: { argb: C.navy2 } } });
  const wsBS = wb.addWorksheet(SN.bs, { properties: { tabColor: { argb: C.navy2 } } });
  const wsCF = wb.addWorksheet(SN.cf, { properties: { tabColor: { argb: C.navy2 } } });
  const wsDCF = wb.addWorksheet(SN.dcf, { properties: { tabColor: { argb: 'FF7030A0' } } });
  const wsP = wb.addWorksheet(SN.peers, { properties: { tabColor: { argb: 'FFED7D31' } } });
  const wsAI = wb.addWorksheet(SN.ai, { properties: { tabColor: { argb: 'FF00B0F0' } } });

  /* ─────────────────────────── INPUTS ─────────────────────────── */
  const IN = {};
  const inRef = (key) => `${sheetRef(SN.inputs)}!$B$${IN[key]}`;
  {
    const ws = wsIn;
    ws.columns = [{ width: 36 }, { width: 20 }, { width: 16 }, { width: 62 }];
    sheetHeader(ws, 'INPUTS & DRIVERS', subtitle, 4);
    tableHeader(ws, 5, ['Line item', 'Value', 'Units', 'Source / notes']);
    let r = 6;
    let lastSection = '';
    const source = companyContext.isListed ? 'Auto-loaded from company filings' : 'User input';
    INPUT_FIELDS.forEach(([section, key, label]) => {
      if (section !== lastSection) { band(ws, r, section, 1, 4); r += 1; lastSection = section; }
      IN[key] = r;
      put(ws, r, 1, label, { indent: 1 });
      put(ws, r, 2, num(inputs[key]), { kind: 'input', numFmt: FMT.int });
      put(ws, r, 3, curr, { align: 'center', color: C.grey });
      put(ws, r, 4, num(inputs[key]) === null ? 'Not reported — enter manually to complete dependent ratios' : source, {
        color: num(inputs[key]) === null ? C.redText : C.grey, italic: num(inputs[key]) === null,
      });
      r += 1;
    });

    r += 1;
    band(ws, r, 'MODEL SETTINGS', 1, 4); r += 1;
    const setting = (key, label, value, fmt, unit, note, kind = 'input') => {
      IN[key] = r;
      put(ws, r, 1, label, { indent: 1 });
      put(ws, r, 2, value, { kind, numFmt: fmt });
      put(ws, r, 3, unit, { align: 'center', color: C.grey });
      put(ws, r, 4, note, { color: C.grey });
      r += 1;
    };
    setting('taxRate', 'Tax rate', 0.21, FMT.pct, '%', 'Used for NOPAT in ROIC and the DCF');
    setting('buffer', 'Borderline band around benchmark', 0.2, FMT.pct, '%', 'Within this % of the benchmark = Borderline (matches dashboard logic)');
    setting('shares', 'Shares outstanding', shares, FMT.int, 'count', shares ? 'Market data' : 'Enter to unlock per-share valuation');
    setting('price', 'Current share price', price, FMT.price, curr, price ? 'Market data' : 'Enter to unlock upside / downside');
    setting('div', 'Display unit divisor', units.div, FMT.int, units.label, 'Statements are shown in this unit (fixed at export)', 'calc');

    r += 1;
    band(ws, r, 'DERIVED METRICS (FORMULAS)', 1, 4); r += 1;
    const derived = (key, label, f, note) => {
      IN[key] = r;
      put(ws, r, 1, label, { indent: 1, bold: true });
      put(ws, r, 2, { f }, { kind: 'calc', numFmt: FMT.int, bold: true });
      put(ws, r, 3, curr, { align: 'center', color: C.grey });
      put(ws, r, 4, note, { color: C.grey });
      r += 1;
    };
    const B = (k) => `B${IN[k]}`;
    derived('ebit', 'EBIT', `IF(COUNT(${B('grossProfit')},${B('operatingExpenses')})<2,"",${B('grossProfit')}-${B('operatingExpenses')})`, 'Gross Profit − Operating Expenses');
    derived('ebitda', 'EBITDA', `IF(ISNUMBER(${B('ebit')}),${B('ebit')}+N(${B('da')}),"")`, 'EBIT + D&A');
    derived('nopat', 'NOPAT', `IF(ISNUMBER(${B('ebit')}),${B('ebit')}*(1-${B('taxRate')}),"")`, 'EBIT × (1 − tax rate)');
    derived('netDebt', 'Net Debt', `IF(COUNT(${B('totalDebt')},${B('cash')})=0,"",N(${B('totalDebt')})-N(${B('cash')}))`, 'Total Debt − Cash');
    derived('wc', 'Net Working Capital', `IF(COUNT(${B('currentAssets')},${B('currentLiabilities')})<2,"",${B('currentAssets')}-${B('currentLiabilities')})`, 'Current Assets − Current Liabilities');
    derived('nca', 'Non-current Assets', `IF(COUNT(${B('totalAssets')},${B('currentAssets')})<2,"",${B('totalAssets')}-${B('currentAssets')})`, 'Total Assets − Current Assets');
    derived('tl', 'Total Liabilities', `IF(COUNT(${B('totalAssets')},${B('equity')})<2,"",${B('totalAssets')}-${B('equity')})`, 'Total Assets − Equity');
    derived('ic', 'Invested Capital', `IF(ISNUMBER(${B('equity')}),${B('equity')}+N(${B('netDebt')}),"")`, 'Equity + Net Debt');
    setView(ws, 1, 5);
  }

  /* ─────────────────────── RATIO DASHBOARD ────────────────────── */
  const RATIO_CELL = {};
  let ratioScoreCell = '';
  let ratioVerdictCell = '';
  {
    const ws = wsR;
    ws.columns = [
      { width: 5 }, { width: 30 }, { width: 13 }, { width: 13 }, { width: 11 },
      { width: 13 }, { width: 13 }, { width: 8 }, { width: 38 }, { width: 50 },
    ];
    sheetHeader(ws, 'FINANCIAL HEALTH — RATIO DASHBOARD', `${subtitle}  |  Benchmarks: ${indLabel}`, 10);

    const I = inRef;
    const isn = (k) => `ISNUMBER(${I(k)})`;
    const div = (a, b) => `IF(AND(${isn(a)},N(${I(b)})<>0),${I(a)}/${I(b)},"")`;
    const F = {
      currentRatio: div('currentAssets', 'currentLiabilities'),
      quickRatio: `IF(AND(${isn('currentAssets')},N(${I('currentLiabilities')})<>0),(${I('currentAssets')}-N(${I('inventory')}))/${I('currentLiabilities')},"")`,
      cashRatio: div('cash', 'currentLiabilities'),
      grossMargin: div('grossProfit', 'revenue'),
      operatingMargin: div('ebit', 'revenue'),
      ebitdaMargin: div('ebitda', 'revenue'),
      netMargin: div('netProfit', 'revenue'),
      roe: div('netProfit', 'equity'),
      roa: div('netProfit', 'totalAssets'),
      roic: `IF(AND(${isn('nopat')},N(${I('ic')})>0),${I('nopat')}/${I('ic')},"")`,
      assetTurnover: div('revenue', 'totalAssets'),
      fixedAssetTurnover: `IF(AND(${isn('revenue')},N(${I('nca')})>0),${I('revenue')}/${I('nca')},"")`,
      receivablesDays: `IF(AND(${isn('receivables')},N(${I('revenue')})<>0),${I('receivables')}/${I('revenue')}*365,"")`,
      inventoryDays: `IF(AND(${isn('inventory')},N(${I('cogs')})<>0),${I('inventory')}/${I('cogs')}*365,"")`,
      daysPayableOutstanding: `IF(AND(N(${I('accountsPayable')})<>0,N(${I('cogs')})<>0),${I('accountsPayable')}/${I('cogs')}*365,"")`,
      cashConversionCycle: `IF(AND(N(${I('revenue')})<>0,N(${I('cogs')})<>0),N(${I('receivables')})/${I('revenue')}*365+N(${I('inventory')})/${I('cogs')}*365-N(${I('accountsPayable')})/${I('cogs')}*365,"")`,
      debtToEquity: div('totalDebt', 'equity'),
      debtToCapital: `IF(N(${I('totalDebt')})+N(${I('equity')})<>0,N(${I('totalDebt')})/(N(${I('totalDebt')})+N(${I('equity')})),"")`,
      netDebtToEbitda: `IF(AND(${isn('netDebt')},N(${I('ebitda')})>0),${I('netDebt')}/${I('ebitda')},"")`,
      interestCoverage: div('ebit', 'interestExpense'),
      equityMultiplier: div('totalAssets', 'equity'),
      cfoToNetIncome: `IF(AND(N(${I('operatingCashFlow')})<>0,N(${I('netProfit')})<>0),${I('operatingCashFlow')}/${I('netProfit')},"")`,
      altmanZ: `IF(N(${I('totalAssets')})=0,"",6.56*N(${I('wc')})/${I('totalAssets')}+3.26*N(${I('netProfit')})/${I('totalAssets')}+6.72*N(${I('ebit')})/${I('totalAssets')}+1.05*IF(N(${I('tl')})>0,N(${I('equity')})/${I('tl')},0))`,
    };
    const fmtFor = (u) => (u === '%' ? FMT.pct : u === 'days' ? FMT.days : u === 'score' ? FMT.score : FMT.mult);

    // KPI tiles
    const tiles = [
      [1, 2, 'HEALTH SCORE'], [3, 4, 'VERDICT'], [5, 6, 'HEALTHY'],
      [7, 7, 'BORDERLINE'], [8, 8, 'CRITICAL'], [9, 9, 'NOT AVAILABLE'], [10, 10, 'SECTOR BENCHMARKS'],
    ];
    tiles.forEach(([c1, c2, lbl]) => {
      if (c2 > c1) { ws.mergeCells(5, c1, 5, c2); ws.mergeCells(6, c1, 6, c2); }
      put(ws, 5, c1, lbl, { bold: true, size: 9, color: C.white, fill: C.navy2, align: 'center' });
    });
    ws.getRow(6).height = 34;

    const hdrRow = 8;
    tableHeader(ws, hdrRow, ['#', 'Metric', 'Value', 'Benchmark', 'Better if', 'Status', 'Gap vs bench', 'Pts', 'Formula', 'What it tells you']);
    let r = hdrRow + 1;
    let lastCat = '';
    let idx = 1;
    const firstRow = r;
    RATIO_DEFS.forEach(([cat, key, label, unit, ftxt, interp]) => {
      if (cat !== lastCat) { band(ws, r, cat, 1, 10); r += 1; lastCat = cat; }
      const bench = INDUSTRY_BENCHMARKS[ind]?.[key] || INDUSTRY_BENCHMARKS.general[key];
      const thr = bench ? (unit === '%' && key !== 'debtToCapital' ? bench.threshold / 100 : bench.threshold) : null;
      const dir = bench?.direction === 'lower' ? 'Lower' : 'Higher';
      const fmt = fmtFor(unit);
      const zebra = idx % 2 === 0 ? C.zebra : undefined;
      RATIO_CELL[key] = `${sheetRef(SN.ratios)}!$C$${r}`;
      const V = `C${r}`, T = `D${r}`, D = `E${r}`, S = `F${r}`;
      const buf = `${sheetRef(SN.inputs)}!$B$${IN.buffer}`;
      put(ws, r, 1, idx, { align: 'center', color: C.grey, fill: zebra });
      put(ws, r, 2, label, { bold: true, fill: zebra });
      put(ws, r, 3, { f: F[key] }, { kind: 'link', numFmt: fmt, bold: true, fill: zebra });
      put(ws, r, 4, thr, { kind: 'input', numFmt: fmt });
      put(ws, r, 5, dir, { align: 'center', fill: zebra });
      put(ws, r, 6, { f: `IF(NOT(ISNUMBER(${V})),"N/A",IF(${D}="Higher",IF(${V}>=${T},"Healthy",IF(${V}>=${T}*(1-${buf}),"Borderline","Critical")),IF(${V}<=${T},"Healthy",IF(${V}<=${T}*(1+${buf}),"Borderline","Critical"))))` }, { align: 'center', bold: true });
      put(ws, r, 7, { f: `IF(ISNUMBER(${V}),IF(${D}="Higher",${V}-${T},${T}-${V}),"")` }, { numFmt: fmt, fill: zebra });
      put(ws, r, 8, { f: `IF(${S}="Healthy",2,IF(${S}="Borderline",1,IF(${S}="Critical",0,"")))` }, { align: 'center', fill: zebra });
      put(ws, r, 9, ftxt, { color: C.grey, italic: true, fill: zebra });
      put(ws, r, 10, interp, { color: C.grey, fill: zebra, wrap: true });
      r += 1; idx += 1;
    });
    const lastRow = r - 1;
    const stat = `$F$${firstRow}:$F$${lastRow}`;
    const pts = `$H$${firstRow}:$H$${lastRow}`;

    put(ws, 6, 1, { f: `IFERROR(ROUND(SUM(${pts})/(COUNT(${pts})*2)*100,0),0)` }, { bold: true, size: 20, align: 'center', numFmt: '0" / 100"' });
    put(ws, 6, 3, { f: `IF(A6>=80,"STRONG",IF(A6>=60,"MODERATE",IF(A6>=40,"BELOW AVERAGE","CRITICAL")))` }, { bold: true, size: 14, align: 'center' });
    put(ws, 6, 5, { f: `COUNTIF(${stat},"Healthy")` }, { bold: true, size: 18, align: 'center', fill: C.greenFill, color: C.greenText });
    put(ws, 6, 7, { f: `COUNTIF(${stat},"Borderline")` }, { bold: true, size: 18, align: 'center', fill: C.amberFill, color: C.amberText });
    put(ws, 6, 8, { f: `COUNTIF(${stat},"Critical")` }, { bold: true, size: 18, align: 'center', fill: C.redFill, color: C.redText });
    put(ws, 6, 9, { f: `COUNTIF(${stat},"N/A")` }, { bold: true, size: 18, align: 'center', fill: C.naFill, color: C.naText });
    put(ws, 6, 10, indLabel, { bold: true, size: 12, align: 'center', color: C.navy2 });
    ratioScoreCell = `${sheetRef(SN.ratios)}!$A$6`;
    ratioVerdictCell = `${sheetRef(SN.ratios)}!$C$6`;

    const scoreRules = (lo, hi, fill, text) => ({
      type: 'expression', formulae: [`AND($A$6>=${lo},$A$6<${hi})`],
      style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: fill } }, font: { color: { argb: text }, bold: true } },
    });
    ['A6:B6', 'C6:D6'].forEach((ref) => ws.addConditionalFormatting({
      ref,
      rules: [
        scoreRules(80, 1000, C.greenFill, C.greenText),
        scoreRules(60, 80, 'FFE2EFDA', 'FF375623'),
        scoreRules(40, 60, C.amberFill, C.amberText),
        scoreRules(-1000, 40, C.redFill, C.redText),
      ],
    }));
    addStatusFormatting(ws, `F${firstRow}:F${lastRow}`);
    addSignFormatting(ws, `G${firstRow}:G${lastRow}`, `G${firstRow}`);

    put(ws, lastRow + 2, 2, 'Blue cells are editable benchmarks — change them (or any input on the Inputs tab) and every status, gap and the health score recalculates.', {
      italic: true, color: C.grey, border: {},
    });
    ws.mergeCells(lastRow + 2, 2, lastRow + 2, 10);
    setView(ws, 2, hdrRow);
  }

  /* ─────────────────────── HISTORICAL HELPERS ─────────────────── */
  const sortYears = (rows) => [...(rows || [])]
    .filter((y) => y && String(y.year || '').trim())
    .sort((a, b) => String(a.year).localeCompare(String(b.year)))
    .slice(-6);
  const yearLabel = (y) => {
    const s = String(y.year).trim();
    return /^\d{4}/.test(s) ? `FY${s.slice(0, 4)}` : s;
  };
  const sc = (v) => (num(v) === null ? null : num(v) / units.div);

  let incYears = sortYears(historical?.income);
  if (!incYears.length) {
    incYears = [{
      year: 'Current', revenue: num(inputs.revenue), cogs: num(inputs.cogs), grossProfit: num(inputs.grossProfit),
      operatingExpenses: num(inputs.operatingExpenses), da: num(inputs.da), interestExpense: num(inputs.interestExpense),
      netProfit: num(inputs.netProfit),
    }];
  }
  let balYears = sortYears(historical?.balance);
  if (!balYears.length) {
    balYears = [{
      year: 'Current', cash: num(inputs.cash), receivables: num(inputs.receivables), inventory: num(inputs.inventory),
      currentAssets: num(inputs.currentAssets), totalAssets: num(inputs.totalAssets), currentLiabilities: num(inputs.currentLiabilities),
      ap: num(inputs.accountsPayable), totalDebt: num(inputs.totalDebt), equity: num(inputs.equity),
    }];
  }
  let cfYears = sortYears(historical?.cashflow);
  const cfFromInputs = !cfYears.length;
  if (cfFromInputs) {
    cfYears = [{ year: 'Current', cfOps: num(inputs.operatingCashFlow), netIncome: num(inputs.netProfit), da: num(inputs.da) }];
  }

  // Generic statement writer. Each row: { label, type, get(i, colLetter, rowOf) , fmt, style }
  function writeStatement(ws, title, years, rows, { cagr = false, note } = {}) {
    const n = years.length;
    const cagrCol = n + 3;
    const lastCol = cagr && n >= 2 ? cagrCol : n + 1;
    ws.getColumn(1).width = 40;
    for (let c = 2; c <= n + 1; c += 1) ws.getColumn(c).width = 14;
    if (cagr && n >= 2) { ws.getColumn(n + 2).width = 3; ws.getColumn(cagrCol).width = 12; }
    sheetHeader(ws, title, subtitle, Math.max(lastCol, 4));
    const hdr = 5;
    tableHeader(ws, hdr, [`${unitTag}`, ...years.map(yearLabel)]);
    if (cagr && n >= 2) tableHeader(ws, hdr, [`CAGR`], cagrCol);
    if (cagr && n >= 2) put(ws, hdr, n + 2, null, { border: {} });

    const rowOf = {};
    let r = hdr + 1;
    rows.forEach((def) => {
      if (def.band) { band(ws, r, def.band, 1, n + 1); r += 1; return; }
      if (def.spacer) { r += 1; return; }
      rowOf[def.key] = r;
      const isPct = def.fmt === FMT.pct;
      const total = !!def.total;
      const border = total
        ? { top: thin(C.black), bottom: def.double ? { style: 'double', color: { argb: C.black } } : thin(), left: thin(), right: thin() }
        : gridBorder;
      put(ws, r, 1, def.label, {
        bold: total, italic: isPct || def.memo, indent: isPct || def.memo ? 2 : total ? 0 : 1,
        color: isPct || def.memo ? C.grey : C.black, border,
      });
      for (let i = 0; i < n; i += 1) {
        const col = colL(i + 2);
        const prev = i > 0 ? colL(i + 1) : null;
        const got = def.get(i, col, prev, rowOf);
        const out = got && typeof got === 'object' && 'v' in got ? got.v : got;
        const isFormula = out && typeof out === 'object' && 'f' in out;
        put(ws, r, i + 2, out === undefined ? null : out, {
          kind: isFormula ? (out.link ? 'link' : 'calc') : (out === null || out === undefined ? 'calc' : 'input'),
          numFmt: def.fmt || FMT.num, bold: total, italic: isPct || def.memo,
          color: isFormula ? (out.link ? C.link : (isPct ? C.grey : C.black)) : undefined,
          border, note: got && got.note,
        });
      }
      if (cagr && n >= 2 && def.cagr) {
        const f = `B${r}`, l = `${colL(n + 1)}${r}`;
        put(ws, r, cagrCol, { f: `IF(AND(N(${f})>0,N(${l})>0),(${l}/${f})^(1/${n - 1})-1,"")` }, { numFmt: FMT.pct, bold: true, color: C.navy2 });
      }
      r += 1;
    });
    if (note) {
      put(ws, r + 1, 1, note, { italic: true, color: C.grey, border: {} });
      ws.mergeCells(r + 1, 1, r + 1, Math.max(lastCol, 6));
    }
    setView(ws, 1, hdr);
    return { rowOf, hdr, n, lastDataCol: colL(n + 1), endRow: r };
  }

  const raw = (v) => (v === null || v === undefined ? null : v);
  const fx = (f) => ({ f });
  const pctOf = (a, b) => (i, col, prev, R) => fx(`IF(AND(ISNUMBER(${col}${R[a]}),N(${col}${R[b]})<>0),${col}${R[a]}/${col}${R[b]},"")`);

  /* ─────────────────────── INCOME STATEMENT ───────────────────── */
  const incCalc = incYears.map((y) => {
    const rev = sc(y.revenue), cogs = sc(y.cogs);
    const gp = rev !== null && cogs !== null ? rev - cogs : sc(y.grossProfit);
    let opex = sc(y.operatingExpenses);
    let opexDerived = false;
    if (opex === null && gp !== null && num(y.operatingIncome) !== null) { opex = gp - sc(y.operatingIncome); opexDerived = true; }
    const ebit = gp !== null && opex !== null ? gp - opex : sc(y.operatingIncome);
    const intExp = num(y.interestExpense) === null ? null : Math.abs(sc(y.interestExpense));
    const intInc = sc(y.interestIncome);
    const preTaxRep = sc(y.preTaxIncome);
    const other = preTaxRep !== null && ebit !== null ? preTaxRep - (ebit - (intExp || 0) + (intInc || 0)) : null;
    const preTax = ebit !== null ? ebit - (intExp || 0) + (intInc || 0) + (other || 0) : preTaxRep;
    const tax = sc(y.tax);
    const niRep = sc(y.netProfit);
    const minority = niRep !== null && preTax !== null ? preTax - (tax || 0) - niRep : null;
    return { rev, cogs, gp, opex, opexDerived, ebit, intExp, intInc, other, preTax, tax, niRep, minority };
  });

  const isOut = writeStatement(wsIS, 'INCOME STATEMENT', incYears, [
    { band: 'REVENUE & GROSS PROFIT' },
    { key: 'rev', label: 'Revenue', total: true, cagr: true, get: (i) => raw(incCalc[i].rev) },
    { key: 'revG', label: 'YoY growth', fmt: FMT.pct, get: (i, col, prev, R) => (prev ? fx(`IF(AND(ISNUMBER(${col}${R.rev}),N(${prev}${R.rev})<>0),${col}${R.rev}/${prev}${R.rev}-1,"")`) : null) },
    { key: 'cogs', label: 'Cost of goods sold', get: (i) => raw(incCalc[i].cogs) },
    { key: 'gp', label: 'Gross Profit', total: true, cagr: true, get: (i, col, prev, R) => (incCalc[i].rev !== null && incCalc[i].cogs !== null ? fx(`${col}${R.rev}-${col}${R.cogs}`) : raw(incCalc[i].gp)) },
    { key: 'gm', label: 'Gross margin', fmt: FMT.pct, get: pctOf('gp', 'rev') },
    { band: 'OPERATING PROFIT' },
    { key: 'opex', label: 'Operating expenses', get: (i) => (incCalc[i].opexDerived ? { v: incCalc[i].opex, note: 'Not separately reported — derived as Gross Profit − reported Operating Income.' } : raw(incCalc[i].opex)) },
    { key: 'rd', label: 'of which: R&D', memo: true, get: (i) => raw(sc(incYears[i].rd)) },
    { key: 'sga', label: 'of which: SG&A', memo: true, get: (i) => raw(sc(incYears[i].sga)) },
    { key: 'ebit', label: 'EBIT (Operating Income)', total: true, cagr: true, get: (i, col, prev, R) => (incCalc[i].gp !== null && incCalc[i].opex !== null ? fx(`${col}${R.gp}-${col}${R.opex}`) : raw(incCalc[i].ebit)) },
    { key: 'ebitM', label: 'EBIT margin', fmt: FMT.pct, get: pctOf('ebit', 'rev') },
    { key: 'da', label: 'Depreciation & amortisation', get: (i) => raw(sc(incYears[i].da)) },
    { key: 'ebitda', label: 'EBITDA', total: true, cagr: true, get: (i, col, prev, R) => fx(`IF(ISNUMBER(${col}${R.ebit}),${col}${R.ebit}+N(${col}${R.da}),"")`) },
    { key: 'ebitdaM', label: 'EBITDA margin', fmt: FMT.pct, get: pctOf('ebitda', 'rev') },
    { band: 'BELOW THE LINE' },
    { key: 'intExp', label: 'Interest expense', get: (i) => raw(incCalc[i].intExp) },
    { key: 'intInc', label: 'Interest income', get: (i) => raw(incCalc[i].intInc) },
    { key: 'other', label: 'Other non-operating items', get: (i) => raw(incCalc[i].other) },
    { key: 'pbt', label: 'Profit Before Tax', total: true, get: (i, col, prev, R) => (incCalc[i].ebit !== null ? fx(`IF(ISNUMBER(${col}${R.ebit}),${col}${R.ebit}-N(${col}${R.intExp})+N(${col}${R.intInc})+N(${col}${R.other}),"")`) : raw(incCalc[i].preTax)) },
    { key: 'tax', label: 'Income tax', get: (i) => raw(incCalc[i].tax) },
    { key: 'etr', label: 'Effective tax rate', fmt: FMT.pct, get: pctOf('tax', 'pbt') },
    { key: 'mi', label: 'Minority interest / other', get: (i) => raw(incCalc[i].minority) },
    { key: 'ni', label: 'Net Income', total: true, double: true, cagr: true, get: (i, col, prev, R) => (incCalc[i].preTax !== null ? fx(`IF(ISNUMBER(${col}${R.pbt}),${col}${R.pbt}-N(${col}${R.tax})-N(${col}${R.mi}),"")`) : raw(incCalc[i].niRep)) },
    { key: 'nm', label: 'Net margin', fmt: FMT.pct, get: pctOf('ni', 'rev') },
    { key: 'niG', label: 'Net income growth', fmt: FMT.pct, get: (i, col, prev, R) => (prev ? fx(`IF(AND(ISNUMBER(${col}${R.ni}),N(${prev}${R.ni})>0),${col}${R.ni}/${prev}${R.ni}-1,"")`) : null) },
    { band: 'PER SHARE' },
    { key: 'eps', label: 'Diluted EPS', fmt: FMT.eps, get: (i) => raw(num(incYears[i].eps)) },
    { key: 'shr', label: 'Diluted shares (bn)', fmt: FMT.eps, get: (i) => raw(num(incYears[i].dilutedShares)) },
  ], { cagr: true, note: 'Blue = reported figures. Black = formulas (subtotals, margins, growth). "Other" and "Minority" rows reconcile formula subtotals to reported profit.' });
  addSignFormatting(wsIS, `C${isOut.rowOf.revG}:${isOut.lastDataCol}${isOut.rowOf.revG}`, `C${isOut.rowOf.revG}`);
  addSignFormatting(wsIS, `C${isOut.rowOf.niG}:${isOut.lastDataCol}${isOut.rowOf.niG}`, `C${isOut.rowOf.niG}`);

  /* ─────────────────────── BALANCE SHEET ──────────────────────── */
  const balCalc = balYears.map((y) => {
    const v = (k) => sc(y[k]);
    const caKnown = ['cash', 'sti', 'receivables', 'inventory'].map(v);
    const caSum = caKnown.reduce((a, b) => a + (b || 0), 0);
    const caRep = v('currentAssets');
    const otherCA = caRep !== null ? caRep - caSum : v('otherCurrentAssets');
    const tca = caRep !== null ? caRep : caSum + (otherCA || 0);
    const ncaKnown = ['ppe', 'goodwill', 'intangibles'].map(v);
    const ncaSum = ncaKnown.reduce((a, b) => a + (b || 0), 0);
    const ta = v('totalAssets');
    const otherNCA = ta !== null ? ta - tca - ncaSum : v('otherNonCurrentAssets');
    const clKnown = ['ap', 'currentDebt', 'deferredRevCurrent'].map(v);
    const clSum = clKnown.reduce((a, b) => a + (b || 0), 0);
    const clRep = v('currentLiabilities');
    const otherCL = clRep !== null ? clRep - clSum : v('otherCurrentLiab');
    const tcl = clRep !== null ? clRep : clSum + (otherCL || 0);
    const eq = v('equity');
    const ltd = v('ltDebt');
    const otherNCL = ta !== null && eq !== null ? ta - eq - tcl - (ltd || 0) : v('otherNonCurrentLiab');
    return { otherCA, otherNCA, otherCL, otherNCL, hasSplitDebt: v('currentDebt') !== null || ltd !== null };
  });

  const bsOut = writeStatement(wsBS, 'BALANCE SHEET', balYears, [
    { band: 'ASSETS' },
    { key: 'cash', label: 'Cash & equivalents', get: (i) => raw(sc(balYears[i].cash)) },
    { key: 'sti', label: 'Short-term investments', get: (i) => raw(sc(balYears[i].sti)) },
    { key: 'rec', label: 'Accounts receivable', get: (i) => raw(sc(balYears[i].receivables)) },
    { key: 'inv', label: 'Inventory', get: (i) => raw(sc(balYears[i].inventory)) },
    { key: 'oca', label: 'Other current assets', get: (i) => raw(balCalc[i].otherCA) },
    { key: 'tca', label: 'Total Current Assets', total: true, get: (i, col, prev, R) => fx(`IF(COUNT(${col}${R.cash}:${col}${R.oca})=0,"",SUM(${col}${R.cash}:${col}${R.oca}))`) },
    { key: 'ppe', label: 'Property, plant & equipment', get: (i) => raw(sc(balYears[i].ppe)) },
    { key: 'gw', label: 'Goodwill', get: (i) => raw(sc(balYears[i].goodwill)) },
    { key: 'intg', label: 'Intangible assets', get: (i) => raw(sc(balYears[i].intangibles)) },
    { key: 'onca', label: 'Other non-current assets', get: (i) => raw(balCalc[i].otherNCA) },
    { key: 'tnca', label: 'Total Non-current Assets', total: true, get: (i, col, prev, R) => fx(`IF(COUNT(${col}${R.ppe}:${col}${R.onca})=0,"",SUM(${col}${R.ppe}:${col}${R.onca}))`) },
    { key: 'ta', label: 'TOTAL ASSETS', total: true, double: true, cagr: true, get: (i, col, prev, R) => fx(`IF(COUNT(${col}${R.tca},${col}${R.tnca})=0,"",N(${col}${R.tca})+N(${col}${R.tnca}))`) },
    { band: 'LIABILITIES' },
    { key: 'ap', label: 'Accounts payable', get: (i) => raw(sc(balYears[i].ap)) },
    { key: 'cd', label: 'Short-term debt', get: (i) => raw(sc(balYears[i].currentDebt)) },
    { key: 'dr', label: 'Deferred revenue', get: (i) => raw(sc(balYears[i].deferredRevCurrent)) },
    { key: 'ocl', label: 'Other current liabilities', get: (i) => raw(balCalc[i].otherCL) },
    { key: 'tcl', label: 'Total Current Liabilities', total: true, get: (i, col, prev, R) => fx(`IF(COUNT(${col}${R.ap}:${col}${R.ocl})=0,"",SUM(${col}${R.ap}:${col}${R.ocl}))`) },
    { key: 'ltd', label: 'Long-term debt', get: (i) => raw(sc(balYears[i].ltDebt)) },
    { key: 'oncl', label: 'Other non-current liabilities', get: (i) => raw(balCalc[i].otherNCL) },
    { key: 'tl', label: 'Total Liabilities', total: true, get: (i, col, prev, R) => fx(`IF(COUNT(${col}${R.tcl},${col}${R.ltd},${col}${R.oncl})=0,"",N(${col}${R.tcl})+N(${col}${R.ltd})+N(${col}${R.oncl}))`) },
    { band: 'EQUITY' },
    { key: 'eq', label: 'Total shareholders\u2019 equity', total: true, get: (i) => raw(sc(balYears[i].equity)) },
    { key: 'apic', label: 'of which: paid-in capital', memo: true, get: (i) => raw(sc(balYears[i].apic)) },
    { key: 're', label: 'of which: retained earnings', memo: true, get: (i) => raw(sc(balYears[i].retainedEarnings)) },
    { key: 'tle', label: 'TOTAL LIABILITIES & EQUITY', total: true, double: true, get: (i, col, prev, R) => fx(`IF(COUNT(${col}${R.tl},${col}${R.eq})=0,"",N(${col}${R.tl})+N(${col}${R.eq}))`) },
    { key: 'chk', label: 'Balance check (should be 0)', memo: true, get: (i, col, prev, R) => fx(`IF(COUNT(${col}${R.ta},${col}${R.tle})<2,"",ROUND(${col}${R.ta}-${col}${R.tle},1))`) },
    { band: 'KEY METRICS' },
    { key: 'debt', label: 'Total debt', total: true, get: (i, col, prev, R) => (balCalc[i].hasSplitDebt ? fx(`N(${col}${R.cd})+N(${col}${R.ltd})`) : raw(sc(balYears[i].totalDebt))) },
    { key: 'nd', label: 'Net debt / (net cash)', get: (i, col, prev, R) => fx(`IF(COUNT(${col}${R.debt},${col}${R.cash})=0,"",N(${col}${R.debt})-N(${col}${R.cash}))`) },
    { key: 'nwc', label: 'Net working capital', get: (i, col, prev, R) => fx(`IF(COUNT(${col}${R.tca},${col}${R.tcl})<2,"",${col}${R.tca}-${col}${R.tcl})`) },
    { key: 'cr', label: 'Current ratio (x)', fmt: FMT.mult, get: pctOf('tca', 'tcl') },
    { key: 'de', label: 'Debt / equity (x)', fmt: FMT.mult, get: pctOf('debt', 'eq') },
    { key: 'dc', label: 'Debt / capital', fmt: FMT.pct, get: (i, col, prev, R) => fx(`IF(N(${col}${R.debt})+N(${col}${R.eq})<>0,N(${col}${R.debt})/(N(${col}${R.debt})+N(${col}${R.eq})),"")`) },
  ], { cagr: true, note: 'Blue = reported. "Other" lines are balancing items so that formula totals tie to the reported totals; the balance check confirms Assets = Liabilities + Equity.' });
  {
    const ref = `B${bsOut.rowOf.chk}:${bsOut.lastDataCol}${bsOut.rowOf.chk}`;
    wsBS.addConditionalFormatting({
      ref,
      rules: [
        { type: 'expression', formulae: [`AND(ISNUMBER(B${bsOut.rowOf.chk}),ABS(B${bsOut.rowOf.chk})<1)`], style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: C.greenFill } }, font: { color: { argb: C.greenText }, bold: true } } },
        { type: 'expression', formulae: [`AND(ISNUMBER(B${bsOut.rowOf.chk}),ABS(B${bsOut.rowOf.chk})>=1)`], style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: C.redFill } }, font: { color: { argb: C.redText }, bold: true } } },
      ],
    });
  }

  /* ─────────────────────── CASH FLOW ──────────────────────────── */
  const neg = (v) => (num(v) === null ? null : -Math.abs(sc(v)));
  const cfCalc = cfYears.map((y) => {
    const ni = sc(y.netIncome), da = sc(y.da), sbc = sc(y.sbc), wc = sc(y.wc), cfo = sc(y.cfOps);
    const capex = neg(y.capex), cfi = sc(y.cfInvesting);
    const bb = neg(y.buybacks), dv = neg(y.dividends), cff = sc(y.cfFinancing);
    return {
      ni, da, sbc, wc, capex, bb, dv,
      otherOp: cfo !== null ? cfo - ((ni || 0) + (da || 0) + (sbc || 0) + (wc || 0)) : null,
      otherInv: cfi !== null ? cfi - (capex || 0) : null,
      otherFin: cff !== null ? cff - (bb || 0) - (dv || 0) : null,
    };
  });
  const isRevRange = `${sheetRef(SN.is)}!$B$${isOut.rowOf.rev}:$${isOut.lastDataCol}$${isOut.rowOf.rev}`;
  const isHdrRange = `${sheetRef(SN.is)}!$B$${isOut.hdr}:$${isOut.lastDataCol}$${isOut.hdr}`;
  writeStatement(wsCF, 'CASH FLOW STATEMENT', cfYears, [
    { band: 'OPERATING ACTIVITIES' },
    { key: 'ni', label: 'Net income', get: (i) => raw(cfCalc[i].ni) },
    { key: 'da', label: 'Depreciation & amortisation', get: (i) => raw(cfCalc[i].da) },
    { key: 'sbc', label: 'Stock-based compensation', get: (i) => raw(cfCalc[i].sbc) },
    { key: 'wc', label: 'Change in working capital', get: (i) => raw(cfCalc[i].wc) },
    { key: 'oop', label: 'Other operating items', get: (i) => raw(cfCalc[i].otherOp) },
    { key: 'cfo', label: 'Cash from Operations', total: true, cagr: true, get: (i, col, prev, R) => fx(`IF(COUNT(${col}${R.ni}:${col}${R.oop})=0,"",SUM(${col}${R.ni}:${col}${R.oop}))`) },
    { band: 'INVESTING ACTIVITIES' },
    { key: 'capex', label: 'Capital expenditure', get: (i) => raw(cfCalc[i].capex) },
    { key: 'oinv', label: 'Other investing items', get: (i) => raw(cfCalc[i].otherInv) },
    { key: 'cfi', label: 'Cash from Investing', total: true, get: (i, col, prev, R) => fx(`IF(COUNT(${col}${R.capex}:${col}${R.oinv})=0,"",SUM(${col}${R.capex}:${col}${R.oinv}))`) },
    { band: 'FINANCING ACTIVITIES' },
    { key: 'bb', label: 'Share buybacks', get: (i) => raw(cfCalc[i].bb) },
    { key: 'dv', label: 'Dividends paid', get: (i) => raw(cfCalc[i].dv) },
    { key: 'ofin', label: 'Other financing items (debt, etc.)', get: (i) => raw(cfCalc[i].otherFin) },
    { key: 'cff', label: 'Cash from Financing', total: true, get: (i, col, prev, R) => fx(`IF(COUNT(${col}${R.bb}:${col}${R.ofin})=0,"",SUM(${col}${R.bb}:${col}${R.ofin}))`) },
    { key: 'net', label: 'Net change in cash', total: true, double: true, get: (i, col, prev, R) => fx(`IF(COUNT(${col}${R.cfo},${col}${R.cfi},${col}${R.cff})=0,"",N(${col}${R.cfo})+N(${col}${R.cfi})+N(${col}${R.cff}))`) },
    { band: 'FREE CASH FLOW' },
    { key: 'fcf', label: 'Free Cash Flow (CFO − Capex)', total: true, cagr: true, get: (i, col, prev, R) => fx(`IF(ISNUMBER(${col}${R.cfo}),${col}${R.cfo}+N(${col}${R.capex}),"")`) },
    { key: 'fcfm', label: 'FCF margin', fmt: FMT.pct, get: (i, col, prev, R) => ({ f: `IFERROR(${col}${R.fcf}/INDEX(${isRevRange},MATCH(${col}$5,${isHdrRange},0)),"")`, link: true }) },
    { key: 'fcfc', label: 'FCF conversion (FCF ÷ Net income)', fmt: FMT.pct, get: pctOf('fcf', 'ni') },
    { key: 'capi', label: 'Capex intensity (% revenue)', fmt: FMT.pct, get: (i, col, prev, R) => ({ f: `IFERROR(-${col}${R.capex}/INDEX(${isRevRange},MATCH(${col}$5,${isHdrRange},0)),"")`, link: true }) },
  ], {
    cagr: true,
    note: cfFromInputs
      ? 'Detailed cash-flow history was not available for this company; the current-period column uses dashboard inputs.'
      : 'Outflows shown as negatives. "Other" lines reconcile line items to reported section totals. Green = linked to Income Statement revenue.',
  });

  /* ─────────────────────────── DCF ────────────────────────────── */
  let dcfEvCell = '', dcfPxCell = '', dcfUpCell = '';
  {
    const ws = wsDCF;
    ws.columns = [{ width: 40 }, { width: 14 }, { width: 14 }, { width: 14 }, { width: 14 }, { width: 14 }, { width: 14 }, { width: 3 }, { width: 44 }];
    sheetHeader(ws, 'DISCOUNTED CASH FLOW VALUATION', subtitle, 9);
    const I = inRef;
    const DIV = I('div');
    const rev0 = num(inputs.revenue);
    const daPct = rev0 && num(inputs.da) ? Math.min(0.15, Math.max(0.01, num(inputs.da) / rev0)) : 0.03;
    const lastCf = cfYears[cfYears.length - 1];
    const lastInc = incYears[incYears.length - 1];
    const capexPct = !cfFromInputs && num(lastCf?.capex) && num(lastInc?.revenue)
      ? Math.min(0.25, Math.max(0.01, Math.abs(num(lastCf.capex)) / num(lastInc.revenue))) : 0.04;
    const growth = DCF_GROWTH[ind] || DCF_GROWTH.general;
    const tgt = DCF_TARGET_MARGIN[ind] ?? 0.22;

    band(ws, 5, 'KEY ASSUMPTIONS', 1, 2);
    put(ws, 5, 9, 'Notes', { bold: true, color: C.white, fill: C.navy });
    const A = {};
    const assume = (key, r, label, value, fmt, note, kind = 'input') => {
      A[key] = `$B$${r}`;
      put(ws, r, 1, label, { indent: 1 });
      put(ws, r, 2, value, { kind, numFmt: fmt });
      put(ws, r, 9, note, { color: C.grey, italic: true });
    };
    assume('wacc', 6, 'WACC', ind === 'finance' ? 0.11 : 0.10, FMT.pct, 'Cost of capital used to discount cash flows');
    assume('g', 7, 'Terminal growth rate', 0.04, FMT.pct, 'Long-run nominal growth (Gordon growth)');
    assume('tax', 8, 'Tax rate', { f: I('taxRate') }, FMT.pct, 'Linked to Inputs tab', 'link');
    assume('tgt', 9, 'Target EBITDA margin (Year 5)', tgt, FMT.pct, `${indLabel} sector norm; margin glides linearly from LTM`);
    assume('da', 10, 'D&A % of revenue', daPct, FMT.pct, 'Derived from LTM D&A where available');
    assume('capex', 11, 'Capex % of revenue', capexPct, FMT.pct, 'Derived from latest cash flow where available');
    assume('nwc', 12, 'Net working capital % of Δ revenue', 0.10, FMT.pct, 'Cash absorbed by growth');
    ['wacc', 'g', 'tax', 'tgt', 'da', 'capex', 'nwc'].forEach((_, k) => { ws.getCell(6 + k, 9).border = gridBorder; });

    const P = 14, H = 15;
    put(ws, P, 1, 'Period', { color: C.grey, italic: true });
    for (let t = 0; t <= 5; t += 1) put(ws, P, 2 + t, t, { color: C.grey, italic: true, align: 'center', numFmt: '0' });
    tableHeader(ws, H, [unitTag, 'LTM (Base)', 'Year 1', 'Year 2', 'Year 3', 'Year 4', 'Year 5']);
    const R = {
      rev: 16, g: 17, ebitda: 18, m: 19, da: 20, ebit: 21, tax: 22, nopat: 23, addDa: 24,
      capex: 25, nwc: 26, ufcf: 27, um: 28, df: 29, pv: 30,
    };
    const lab = (r, txt, o = {}) => put(ws, r, 1, txt, { indent: o.total ? 0 : 1, bold: !!o.total, italic: !!o.pct, color: o.pct ? C.grey : C.black, border: o.border });
    const totalBorder = { top: thin(C.black), bottom: thin(), left: thin(), right: thin() };
    lab(R.rev, 'Revenue', { total: true });
    lab(R.g, 'Revenue growth', { pct: true });
    lab(R.ebitda, 'EBITDA', { total: true });
    lab(R.m, 'EBITDA margin', { pct: true });
    lab(R.da, 'Less: D&A');
    lab(R.ebit, 'EBIT', { total: true, border: totalBorder });
    lab(R.tax, 'Less: Taxes on EBIT');
    lab(R.nopat, 'NOPAT', { total: true, border: totalBorder });
    lab(R.addDa, 'Plus: D&A');
    lab(R.capex, 'Less: Capital expenditure');
    lab(R.nwc, 'Less: Increase in net working capital');
    lab(R.ufcf, 'Unlevered Free Cash Flow', { total: true, border: { top: thin(C.black), bottom: { style: 'double', color: { argb: C.black } }, left: thin(), right: thin() } });
    lab(R.um, 'UFCF margin', { pct: true });
    lab(R.df, 'Discount factor', { pct: true });
    lab(R.pv, 'PV of UFCF', { total: true });

    put(ws, R.rev, 2, { f: `IFERROR(${I('revenue')}/${DIV},"")` }, { kind: 'link', numFmt: FMT.num, bold: true });
    put(ws, R.g, 2, null, { numFmt: FMT.pct });
    put(ws, R.ebitda, 2, { f: `IFERROR(${I('ebitda')}/${DIV},"")` }, { kind: 'link', numFmt: FMT.num, bold: true });
    put(ws, R.m, 2, { f: `IF(AND(ISNUMBER(B${R.ebitda}),N(B${R.rev})<>0),B${R.ebitda}/B${R.rev},"")` }, { numFmt: FMT.pct, italic: true, color: C.grey });
    [R.da, R.ebit, R.tax, R.nopat, R.addDa, R.capex, R.nwc, R.ufcf, R.um, R.df, R.pv].forEach((rr) => put(ws, rr, 2, null, { numFmt: FMT.num }));

    for (let t = 1; t <= 5; t += 1) {
      const c = 2 + t, L = colL(c), Lp = colL(c - 1);
      const T = `${L}$${P}`;
      put(ws, R.rev, c, { f: `IFERROR(${Lp}${R.rev}*(1+${L}${R.g}),"")` }, { numFmt: FMT.num, bold: true });
      put(ws, R.g, c, growth[t - 1], { kind: 'input', numFmt: FMT.pct });
      put(ws, R.ebitda, c, { f: `IFERROR(${L}${R.rev}*${L}${R.m},"")` }, { numFmt: FMT.num, bold: true });
      put(ws, R.m, c, { f: `IF(ISNUMBER($B$${R.m}),$B$${R.m}+(${A.tgt}-$B$${R.m})*${T}/5,${A.tgt})` }, { numFmt: FMT.pct, italic: true, color: C.grey });
      put(ws, R.da, c, { f: `IFERROR(-${L}${R.rev}*${A.da},"")` }, { numFmt: FMT.num });
      put(ws, R.ebit, c, { f: `IFERROR(${L}${R.ebitda}+${L}${R.da},"")` }, { numFmt: FMT.num, bold: true, border: totalBorder });
      put(ws, R.tax, c, { f: `IFERROR(-MAX(0,${L}${R.ebit})*${A.tax},"")` }, { numFmt: FMT.num });
      put(ws, R.nopat, c, { f: `IFERROR(${L}${R.ebit}+${L}${R.tax},"")` }, { numFmt: FMT.num, bold: true, border: totalBorder });
      put(ws, R.addDa, c, { f: `IFERROR(-${L}${R.da},"")` }, { numFmt: FMT.num });
      put(ws, R.capex, c, { f: `IFERROR(-${L}${R.rev}*${A.capex},"")` }, { numFmt: FMT.num });
      put(ws, R.nwc, c, { f: `IFERROR(-(${L}${R.rev}-${Lp}${R.rev})*${A.nwc},"")` }, { numFmt: FMT.num });
      put(ws, R.ufcf, c, { f: `IFERROR(${L}${R.nopat}+${L}${R.addDa}+${L}${R.capex}+${L}${R.nwc},"")` }, {
        numFmt: FMT.num, bold: true, fill: 'FFEAF1FB',
        border: { top: thin(C.black), bottom: { style: 'double', color: { argb: C.black } }, left: thin(), right: thin() },
      });
      put(ws, R.um, c, { f: `IFERROR(${L}${R.ufcf}/${L}${R.rev},"")` }, { numFmt: FMT.pct, italic: true, color: C.grey });
      put(ws, R.df, c, { f: `1/(1+${A.wacc})^${T}` }, { numFmt: '0.000', italic: true, color: C.grey });
      put(ws, R.pv, c, { f: `IFERROR(${L}${R.ufcf}*${L}${R.df},"")` }, { numFmt: FMT.num, bold: true });
    }

    // Valuation bridge
    const V0 = 32;
    band(ws, V0, 'VALUATION SUMMARY', 1, 2);
    const vrow = (r, label, f, fmt, o = {}) => {
      put(ws, r, 1, label, { indent: o.total ? 0 : 1, bold: !!o.total });
      put(ws, r, 2, { f }, { kind: o.link ? 'link' : 'calc', numFmt: fmt, bold: !!o.total, fill: o.fill, border: o.border });
    };
    vrow(V0 + 1, 'Sum of PV of UFCF (Years 1–5)', `SUM(C${R.pv}:G${R.pv})`, FMT.num);
    vrow(V0 + 2, 'Terminal value (Gordon growth)', `IF(${A.wacc}>${A.g},IFERROR(G${R.ufcf}*(1+${A.g})/(${A.wacc}-${A.g}),""),"")`, FMT.num);
    vrow(V0 + 3, 'PV of terminal value', `IFERROR(B${V0 + 2}*G${R.df},"")`, FMT.num);
    vrow(V0 + 4, 'Enterprise Value', `IFERROR(B${V0 + 1}+B${V0 + 3},"")`, FMT.num, { total: true, fill: 'FFEAF1FB', border: totalBorder });
    vrow(V0 + 5, 'Terminal value as % of EV', `IFERROR(B${V0 + 3}/B${V0 + 4},"")`, FMT.pct);
    vrow(V0 + 6, 'Less: Net debt', `IFERROR(${I('netDebt')}/${DIV},0)`, FMT.num, { link: true });
    vrow(V0 + 7, 'Equity Value', `IFERROR(B${V0 + 4}-N(B${V0 + 6}),"")`, FMT.num, { total: true, fill: 'FFEAF1FB', border: totalBorder });
    vrow(V0 + 8, 'Shares outstanding (mn)', `IF(N(${I('shares')})>0,${I('shares')}/1000000,"")`, FMT.num, { link: true });
    vrow(V0 + 9, 'Implied value per share', `IFERROR(B${V0 + 7}*${DIV}/${I('shares')},"")`, FMT.price, { total: true });
    vrow(V0 + 10, 'Current share price', `IF(N(${I('price')})>0,${I('price')},"")`, FMT.price, { link: true });
    vrow(V0 + 11, 'Upside / (downside)', `IFERROR(B${V0 + 9}/B${V0 + 10}-1,"")`, FMT.pct, { total: true });
    vrow(V0 + 12, 'Implied EV / LTM EBITDA', `IFERROR(B${V0 + 4}/B${R.ebitda},"")`, FMT.mult);
    addSignFormatting(ws, `B${V0 + 11}`, `B${V0 + 11}`);
    dcfEvCell = `${sheetRef(SN.dcf)}!$B$${V0 + 4}`;
    dcfPxCell = `${sheetRef(SN.dcf)}!$B$${V0 + 9}`;
    dcfUpCell = `${sheetRef(SN.dcf)}!$B$${V0 + 11}`;

    if (ind === 'finance') {
      put(ws, V0 + 1, 9, 'Note: EBITDA-based DCF is not meaningful for banks / lenders. Prefer P/B vs ROE or a dividend discount model; shown for reference only.', {
        italic: true, color: C.redText, wrap: true, border: {},
      });
      ws.mergeCells(V0 + 1, 9, V0 + 4, 9);
    }

    // Sensitivity tables
    const sens = (top, title, cellFormula, fmt) => {
      band(ws, top, title, 1, 7);
      put(ws, top + 1, 2, 'WACC ↓  /  g →', { bold: true, align: 'center', fill: C.navy2, color: C.white });
      const gOff = [-0.01, -0.005, 0, 0.005, 0.01];
      const wOff = [-0.02, -0.01, 0, 0.01, 0.02];
      gOff.forEach((o, j) => put(ws, top + 1, 3 + j, { f: `${A.g}${o >= 0 ? '+' : ''}${o}` }, { bold: true, numFmt: FMT.pct, align: 'center', fill: C.navy2, color: C.white }));
      wOff.forEach((o, k) => {
        const rr = top + 2 + k;
        put(ws, rr, 2, { f: `${A.wacc}${o >= 0 ? '+' : ''}${o}` }, { bold: true, numFmt: FMT.pct, align: 'center', fill: C.navy2, color: C.white });
        gOff.forEach((_, j) => {
          const cl = colL(3 + j);
          const center = k === 2 && j === 2;
          put(ws, rr, 3 + j, { f: cellFormula(`$B${rr}`, `${cl}$${top + 1}`, rr, cl) }, {
            numFmt: fmt, align: 'center', bold: center,
            border: center ? { top: thin(C.black), bottom: thin(C.black), left: thin(C.black), right: thin(C.black) } : gridBorder,
          });
        });
      });
      ws.addConditionalFormatting({
        ref: `C${top + 2}:G${top + 6}`,
        rules: [{ type: 'colorScale', cfvo: [{ type: 'min' }, { type: 'percentile', value: 50 }, { type: 'max' }], color: [{ argb: 'FFF8696B' }, { argb: 'FFFFEB84' }, { argb: 'FF63BE7B' }] }],
      });
      return top + 7;
    };
    const S1 = V0 + 14;
    const evF = (w, g) => `IF(${w}>${g},IFERROR(SUMPRODUCT($C$${R.ufcf}:$G$${R.ufcf}/(1+${w})^$C$${P}:$G$${P})+$G$${R.ufcf}*(1+${g})/(${w}-${g})/(1+${w})^5,""),"")`;
    const next = sens(S1, 'SENSITIVITY — ENTERPRISE VALUE', (w, g) => evF(w, g), FMT.num);
    sens(next + 1, 'SENSITIVITY — IMPLIED VALUE PER SHARE', (w, g, rr, cl) => `IFERROR((${cl}${rr - next + S1 - 1}-N($B$${V0 + 6}))*${DIV}/${I('shares')},"")`, FMT.price);
    setView(ws, 1, H);
  }

  /* ─────────────────────────── PEERS ──────────────────────────── */
  {
    const ws = wsP;
    const peers = SECTOR_COMPANIES[ind] || SECTOR_COMPANIES.general || [];
    const cols = COMPARISON_RATIOS;
    ws.getColumn(1).width = 30;
    ws.getColumn(2).width = 10;
    cols.forEach((_, j) => { ws.getColumn(3 + j).width = 13; });
    const lastCol = 2 + cols.length;
    sheetHeader(ws, 'PEER BENCHMARKING', `${subtitle}  |  Peer set: ${indLabel}`, lastCol);
    const hdr = 5;
    tableHeader(ws, hdr, ['Company', 'Ticker', ...cols.map((c) => c.label)]);
    const better = {};
    cols.forEach((c) => { better[c.key] = (INDUSTRY_BENCHMARKS.general[c.key]?.direction || 'higher') === 'higher'; });
    const fmtOf = (u) => (u === '%' ? FMT.pct : u.trim() === 'days' ? FMT.days : FMT.mult);

    let r = hdr + 1;
    const firstPeer = r;
    peers.forEach((p, k) => {
      const z = k % 2 ? C.zebra : undefined;
      put(ws, r, 1, p.name, { fill: z, bold: true });
      put(ws, r, 2, p.ticker, { fill: z, align: 'center', color: C.grey });
      cols.forEach((c, j) => {
        const v = num(p[c.key]);
        put(ws, r, 3 + j, v === null ? null : (c.unit === '%' ? v / 100 : v), { kind: 'input', numFmt: fmtOf(c.unit) });
      });
      r += 1;
    });
    const lastPeer = r - 1;
    const statRow = (label, fn, opts = {}) => {
      put(ws, r, 1, label, { bold: true, fill: opts.fill || C.band, color: C.bandText });
      put(ws, r, 2, null, { fill: opts.fill || C.band });
      cols.forEach((c, j) => {
        const L = colL(3 + j);
        put(ws, r, 3 + j, { f: fn(L, c) }, { numFmt: opts.fmt || fmtOf(c.unit), bold: true, fill: opts.fill || C.band, kind: opts.kind || 'calc', color: opts.color });
      });
      r += 1;
      return r - 1;
    };
    const rng = (L) => `${L}${firstPeer}:${L}${lastPeer}`;
    if (peers.length) {
      statRow('Peer median', (L) => `IFERROR(MEDIAN(${rng(L)}),"")`);
      statRow('Peer mean', (L) => `IFERROR(AVERAGE(${rng(L)}),"")`);
      statRow('Peer high', (L) => `IFERROR(MAX(${rng(L)}),"")`);
      statRow('Peer low', (L) => `IFERROR(MIN(${rng(L)}),"")`);
    }
    const coRow = r;
    put(ws, r, 1, co, { bold: true, fill: 'FFFFF2CC', color: C.navy });
    put(ws, r, 2, ticker || '—', { fill: 'FFFFF2CC', align: 'center' });
    cols.forEach((c, j) => {
      put(ws, r, 3 + j, { f: `IF(ISNUMBER(${RATIO_CELL[c.key]}),${RATIO_CELL[c.key]},"")` }, {
        kind: 'link', numFmt: fmtOf(c.unit), bold: true, fill: 'FFFFF2CC',
        border: { top: thin(C.gold), bottom: thin(C.gold), left: thin(), right: thin() },
      });
    });
    r += 1;
    if (peers.length) {
      statRow('Rank vs peers (1 = best)', (L, c) => `IF(ISNUMBER(${L}${coRow}),COUNTIF(${rng(L)},"${better[c.key] ? '>' : '<'}"&${L}${coRow})+1&" of "&${peers.length + 1},"")`, { fmt: '@', fill: C.white, color: C.navy2 });
      statRow('vs peer median', (L, c) => `IF(AND(ISNUMBER(${L}${coRow}),ISNUMBER(${L}${lastPeer + 1})),IF(${better[c.key] ? `${L}${coRow}>=${L}${lastPeer + 1}` : `${L}${coRow}<=${L}${lastPeer + 1}`},"Above","Below"),"")`, { fmt: '@', fill: C.white });
      const vsRow = r - 1;
      ws.addConditionalFormatting({
        ref: `C${vsRow}:${colL(lastCol)}${vsRow}`,
        rules: [
          { type: 'containsText', operator: 'containsText', text: 'Above', style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: C.greenFill } }, font: { color: { argb: C.greenText }, bold: true } } },
          { type: 'containsText', operator: 'containsText', text: 'Below', style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: C.redFill } }, font: { color: { argb: C.redText }, bold: true } } },
        ],
      });
      cols.forEach((c, j) => {
        const L = colL(3 + j);
        const lo = { argb: 'FFF8696B' }, mid = { argb: 'FFFFEB84' }, hi = { argb: 'FF63BE7B' };
        ws.addConditionalFormatting({
          ref: `${L}${firstPeer}:${L}${lastPeer}`,
          rules: [{ type: 'colorScale', cfvo: [{ type: 'min' }, { type: 'percentile', value: 50 }, { type: 'max' }], color: better[c.key] ? [lo, mid, hi] : [hi, mid, lo] }],
        });
      });
    }
    put(ws, r + 1, 1, 'Peer figures are illustrative reference values (blue). Company row links live to the Ratio Dashboard (green). Colour scale: green = stronger, red = weaker.', { italic: true, color: C.grey, border: {} });
    ws.mergeCells(r + 1, 1, r + 1, lastCol);
    setView(ws, 2, hdr);
  }

  /* ─────────────────────────── AI INSIGHTS ────────────────────── */
  {
    const ws = wsAI;
    ws.columns = [{ width: 6 }, { width: 34 }, { width: 14 }, { width: 80 }];
    sheetHeader(ws, 'AI INSIGHTS & ACTION PLAN', subtitle, 4);
    let r = 5;
    const ins = aiInsights || {};
    if (!ins.executive_summary && !(ins.top_risks || []).length) {
      put(ws, r, 1, 'Run "AI Insights" on the dashboard before exporting to include the executive summary, risks, opportunities and action plan.', { italic: true, color: C.grey, border: {} });
      ws.mergeCells(r, 1, r, 4);
    } else {
      band(ws, r, 'EXECUTIVE SUMMARY', 1, 4); r += 1;
      ws.mergeCells(r, 1, r, 4);
      put(ws, r, 1, ins.executive_summary || '', { wrap: true, align: 'left' });
      ws.getRow(r).height = Math.min(160, 18 + Math.ceil(String(ins.executive_summary || '').length / 130) * 15);
      r += 2;
      const lvl = (v) => String(v || '').toUpperCase();
      const block = (title, items, tagKey, tagLabel) => {
        band(ws, r, title, 1, 4); r += 1;
        tableHeader(ws, r, ['#', 'Item', tagLabel, 'Detail']); r += 1;
        const start = r;
        (items || []).forEach((it, k) => {
          put(ws, r, 1, k + 1, { align: 'center', color: C.grey });
          put(ws, r, 2, it.title || it.action || '', { bold: true, wrap: true });
          put(ws, r, 3, lvl(it[tagKey]), { align: 'center', bold: true });
          put(ws, r, 4, it.description || [it.timeline && `Timeline: ${it.timeline}`, it.expected_impact && `Impact: ${it.expected_impact}`].filter(Boolean).join('  |  '), { wrap: true, color: C.grey });
          ws.getRow(r).height = 32;
          r += 1;
        });
        if (r > start) {
          ws.addConditionalFormatting({
            ref: `C${start}:C${r - 1}`,
            rules: [
              { type: 'containsText', operator: 'containsText', text: 'HIGH', style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: tagKey === 'impact' ? C.greenFill : C.redFill } }, font: { color: { argb: tagKey === 'impact' ? C.greenText : C.redText }, bold: true } } },
              { type: 'containsText', operator: 'containsText', text: 'MEDIUM', style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: C.amberFill } }, font: { color: { argb: C.amberText }, bold: true } } },
              { type: 'containsText', operator: 'containsText', text: 'LOW', style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: tagKey === 'impact' ? C.naFill : C.greenFill } }, font: { color: { argb: tagKey === 'impact' ? C.naText : C.greenText }, bold: true } } },
            ],
          });
        }
        r += 1;
      };
      block('RISK SIGNALS', ins.top_risks, 'urgency', 'Urgency');
      block('OPPORTUNITIES', ins.top_opportunities, 'impact', 'Impact');
      block('PRIORITY ACTIONS', (ins.priority_actions || []).map((a) => ({ ...a, title: a.action, description: '' })), 'timeline', 'Timeline');
    }
    setView(ws, 0, 4);
  }

  /* ─────────────────────────── COVER ──────────────────────────── */
  {
    const ws = wsCover;
    ws.columns = [{ width: 3 }, { width: 34 }, { width: 22 }, { width: 3 }, { width: 34 }, { width: 22 }];
    ws.mergeCells('A1:F2');
    const t = ws.getCell('A1');
    t.value = co.toUpperCase();
    t.font = { name: FONT, size: 24, bold: true, color: { argb: C.white } };
    t.fill = solid(C.navy);
    t.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    ws.getRow(1).height = 30; ws.getRow(2).height = 22;
    ws.mergeCells('A3:F3');
    const s = ws.getCell('A3');
    s.value = 'FINANCIAL HEALTH & VALUATION MODEL  |  Investment-banking format';
    s.font = { name: FONT, size: 11, bold: true, color: { argb: C.gold } };
    s.fill = solid(C.navy);
    s.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    ws.getRow(3).height = 22;
    ws.mergeCells('A4:F4');
    ws.getCell('A4').fill = solid(C.gold);
    ws.getRow(4).height = 4;

    const kv = (r, c, k, v, o = {}) => {
      put(ws, r, c, k, { bold: true, color: C.navy2, fill: C.zebra });
      put(ws, r, c + 1, v, { kind: o.kind || 'text', numFmt: o.fmt, align: o.align || 'right', bold: !!o.bold, color: o.color });
    };
    band(ws, 6, 'COMPANY PROFILE', 2, 3);
    kv(7, 2, 'Company', co);
    kv(8, 2, 'Ticker', ticker || '—');
    kv(9, 2, 'Sector benchmark set', indLabel);
    kv(10, 2, 'Reporting currency', curr);
    kv(11, 2, 'Statement units', units.label);
    kv(12, 2, 'Model date', today);

    band(ws, 6, 'KEY OUTPUTS (LIVE LINKS)', 5, 6);
    kv(7, 5, 'Health score', { f: ratioScoreCell }, { kind: 'link', fmt: '0" / 100"', bold: true });
    kv(8, 5, 'Verdict', { f: ratioVerdictCell }, { kind: 'link', bold: true });
    kv(9, 5, 'Revenue (LTM)', { f: `IFERROR(${inRef('revenue')}/${inRef('div')},"")` }, { kind: 'link', fmt: FMT.num });
    kv(10, 5, 'EBITDA margin', { f: RATIO_CELL.ebitdaMargin }, { kind: 'link', fmt: FMT.pct });
    kv(11, 5, 'Net margin', { f: RATIO_CELL.netMargin }, { kind: 'link', fmt: FMT.pct });
    kv(12, 5, 'Return on equity', { f: RATIO_CELL.roe }, { kind: 'link', fmt: FMT.pct });
    kv(13, 5, 'Debt / equity', { f: RATIO_CELL.debtToEquity }, { kind: 'link', fmt: FMT.mult });
    kv(14, 5, 'DCF enterprise value', { f: dcfEvCell }, { kind: 'link', fmt: FMT.num, bold: true });
    kv(15, 5, 'Implied value per share', { f: dcfPxCell }, { kind: 'link', fmt: FMT.price });
    kv(16, 5, 'Upside / (downside)', { f: dcfUpCell }, { kind: 'link', fmt: FMT.pct, bold: true });
    ws.addConditionalFormatting({
      ref: 'F7',
      rules: [
        { type: 'cellIs', operator: 'greaterThanOrEqual', formulae: ['70'], style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: C.greenFill } }, font: { color: { argb: C.greenText }, bold: true } } },
        { type: 'cellIs', operator: 'between', formulae: ['40', '69.999'], style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: C.amberFill } }, font: { color: { argb: C.amberText }, bold: true } } },
        { type: 'cellIs', operator: 'lessThan', formulae: ['40'], style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: C.redFill } }, font: { color: { argb: C.redText }, bold: true } } },
      ],
    });
    addSignFormatting(ws, 'F16', 'F16');

    band(ws, 18, 'MODEL CONTENTS', 2, 3);
    const contents = [
      [SN.inputs, 'Editable drivers, settings & derived metrics'],
      [SN.ratios, '23 ratios vs sector benchmarks, status & score'],
      [SN.is, 'Historical P&L with margins, growth & CAGR'],
      [SN.bs, 'Assets, liabilities, equity + balance check'],
      [SN.cf, 'CFO / CFI / CFF and free cash flow'],
      [SN.dcf, '5-year UFCF DCF with sensitivity tables'],
      [SN.peers, 'Sector peer comparison, rank & colour scales'],
      [SN.ai, 'AI summary, risks, opportunities, actions'],
    ];
    contents.forEach(([name, desc], k) => {
      const r = 19 + k;
      const cell = put(ws, r, 2, name, { bold: true, color: 'FF0563C1' });
      cell.value = { text: name, hyperlink: `#${sheetRef(name)}!A1` };
      cell.font = { name: FONT, size: 10, bold: true, underline: true, color: { argb: 'FF0563C1' } };
      put(ws, r, 3, desc, { color: C.grey, align: 'left' });
    });

    band(ws, 18, 'COLOUR CODING', 5, 6);
    const legend = [
      ['1,234.0', 'Hard-coded input / reported figure', { kind: 'input' }],
      ['1,234.0', 'Formula on the same sheet', { kind: 'calc' }],
      ['1,234.0', 'Formula linked from another sheet', { kind: 'link' }],
      ['Healthy', 'At or better than sector benchmark', { fill: C.greenFill, color: C.greenText, bold: true }],
      ['Borderline', 'Within the borderline band of benchmark', { fill: C.amberFill, color: C.amberText, bold: true }],
      ['Critical', 'Materially worse than benchmark', { fill: C.redFill, color: C.redText, bold: true }],
    ];
    legend.forEach(([sample, desc, o], k) => {
      put(ws, 19 + k, 5, sample, { ...o, align: 'center' });
      put(ws, 19 + k, 6, desc, { color: C.grey, align: 'left' });
    });
    ws.getColumn(6).width = 40;

    put(ws, 28, 2, 'All figures are formula-driven: edit any blue cell (Inputs, benchmarks, DCF assumptions) and the workbook recalculates. For informational purposes only — not investment advice.', {
      italic: true, color: C.grey, wrap: true, border: {},
    });
    ws.mergeCells(28, 2, 29, 6);
    ws.views = [{ showGridLines: false, zoomScale: 100 }];
    ws.pageSetup = { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 1, paperSize: 9 };
  }

  return wb;
}

export async function downloadIbWorkbook(params) {
  const wb = await buildIbWorkbook(params);
  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const co = (params.companyContext?.name || 'Valoreva').replace(/[^\w-]+/g, '-');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Valoreva-${co}-IB-Model.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
