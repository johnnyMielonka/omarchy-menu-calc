.pragma library

// Parsing and formatting for the inline currency converter. Deliberately pure:
// no I/O lives here, so everything about network access stays visible in
// Menu.qml next to the other Process blocks.

// The currencies the ECB reference feed carries. Anything else is rejected at
// parse time so that words like "to" or "in" can never be mistaken for money.
var SUPPORTED = [
  "AUD", "BGN", "BRL", "CAD", "CHF", "CNY", "CZK", "DKK", "EUR", "GBP",
  "HKD", "HUF", "IDR", "ILS", "INR", "ISK", "JPY", "KRW", "MXN", "MYR",
  "NOK", "NZD", "PHP", "PLN", "RON", "SEK", "SGD", "THB", "TRY", "USD", "ZAR"
]

// Single-token spellings people actually type. "$" is taken as USD.
var SYMBOLS = {
  "$": "USD",
  "€": "EUR",
  "£": "GBP",
  "¥": "JPY",
  "₹": "INR",
  "₩": "KRW",
  "₺": "TRY",
  "₪": "ILS",
  "zł": "PLN",
  "kč": "CZK"
}

// Currencies that are not quoted with cents.
var ZERO_DECIMAL = { "JPY": true, "KRW": true, "IDR": true, "HUF": true, "ISK": true }

// "100 usd to eur", "100$ in €", "usd 100 -> eur"
var PATTERNS = [
  /^\s*([0-9][0-9 \u00a0,.']*)\s*([a-z$€£¥₹₩₺₪]{1,3})\s*(?:to|in|into|->|→)\s*([a-z$€£¥₹₩₺₪]{1,3})\s*$/i,
  /^\s*([a-z$€£¥₹₩₺₪]{1,3})\s*([0-9][0-9 \u00a0,.']*)\s*(?:to|in|into|->|→)\s*([a-z$€£¥₹₩₺₪]{1,3})\s*$/i
]

function currency(token) {
  if (token === null || token === undefined) return null
  var raw = String(token).trim()
  if (!raw) return null
  var lower = raw.toLowerCase()
  if (SYMBOLS[lower]) return SYMBOLS[lower]
  var upper = lower.toUpperCase()
  return SUPPORTED.indexOf(upper) !== -1 ? upper : null
}

function parseAmount(text) {
  var cleaned = String(text).replace(/[\s\u00a0']/g, "").replace(/,/g, "")
  if (!cleaned || !/^[0-9]*\.?[0-9]+$/.test(cleaned)) return null
  var value = Number(cleaned)
  return isFinite(value) ? value : null
}

// Returns { amount, from, to } for a conversion query, null for anything else.
function parseQuery(input) {
  var text = String(input || "")
  for (var i = 0; i < PATTERNS.length; i++) {
    var m = PATTERNS[i].exec(text)
    if (!m) continue

    // Pattern 1 is amount-first, pattern 2 is code-first.
    var amountText = i === 0 ? m[1] : m[2]
    var fromToken = i === 0 ? m[2] : m[1]
    var toToken = m[3]

    var amount = parseAmount(amountText)
    var from = currency(fromToken)
    var to = currency(toToken)
    if (amount === null || !from || !to) return null
    if (from === to) return null
    return { amount: amount, from: from, to: to }
  }
  return null
}

// rates is the USD-based map from the feed, with USD: 1 filled in.
function crossRate(rates, from, to) {
  if (!rates) return null
  var source = Number(rates[from])
  var target = Number(rates[to])
  if (!isFinite(source) || !isFinite(target) || source === 0) return null
  return target / source
}

function decimals(code) {
  return ZERO_DECIMAL[code] ? 0 : 2
}

function formatAmount(value, code) {
  var fixed = groupThousands(Number(value).toFixed(decimals(code)))
  return fixed + " " + code
}

// Plain, ungrouped digits for the clipboard so the result pastes into a
// spreadsheet or the calculator above.
function plain(value, code) {
  return Number(value).toFixed(decimals(code))
}

function groupThousands(fixed) {
  var negative = fixed.charAt(0) === "-"
  var body = negative ? fixed.substring(1) : fixed
  var parts = body.split(".")
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, "\u2009")
  return (negative ? "-" : "") + parts.join(".")
}
