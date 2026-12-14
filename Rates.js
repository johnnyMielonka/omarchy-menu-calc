.pragma library

// Parsing and formatting for the inline currency converter. Deliberately pure:
// no I/O lives here, so everything about network access stays visible in
// Menu.qml next to the other Process blocks.

// The currencies the ECB reference feed quotes. A code can be absent from a
// feed (retired, or not quoted that day), so a loaded feed is not a promise
// that every one of these converts. Anything else is rejected at parse time so
// that words like "to" or "in" can never be mistaken for money.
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
  /^\s*([0-9][0-9 \u00a0,.']*)\s*([a-z$€£¥₹₩₺₪łč]{1,3})\s*(?:to|in|into|->|→)\s*([a-z$€£¥₹₩₺₪łč]{1,3})\s*$/i,
  /^\s*([a-z$€£¥₹₩₺₪łč]{1,3})\s*([0-9][0-9 \u00a0,.']*)\s*(?:to|in|into|->|→)\s*([a-z$€£¥₹₩₺₪łč]{1,3})\s*$/i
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
  var cleaned = String(text).replace(/[\s\u00a0']/g, "")
  // No commas at all. "100,50" is a hundred and a half where I live and ten
  // thousand and fifty elsewhere, and "1,000" is the same argument the other
  // way round. The calculator refuses to guess and so does this; the README
  // already tells you to leave separators out.
  if (cleaned.indexOf(",") !== -1) return null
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
  var source = Number(rates[String(from).toUpperCase()])
  var target = Number(rates[String(to).toUpperCase()])
  if (!isFinite(source) || !isFinite(target) || source <= 0 || target <= 0) return null
  return target / source
}

// The code that keeps a pair from converting, "" when both sides have a rate.
// A loaded feed can lack a code, and that is not the same as "no feed yet".
function missingCode(rates, from, to) {
  if (!rates) return ""
  var source = String(from).toUpperCase()
  var target = String(to).toUpperCase()
  if (rates[source] === undefined) return source
  if (rates[target] === undefined) return target
  return ""
}

function decimals(code) {
  return ZERO_DECIMAL[code] ? 0 : 2
}

// "1 IDR to EUR" is 0.0000554, and rounded to the code's two decimals it
// prints "0.00 EUR" — which reads as nothing at all. A nonzero amount that
// would vanish keeps digits until it is visible.
function fixedAmount(value, code) {
  var number = Number(value)
  var digits = decimals(code)
  if (number === 0 || Number(number.toFixed(digits)) !== 0) return number.toFixed(digits)
  var wider = number.toFixed(8)
  if (Number(wider) !== 0) return wider.replace(/0+$/, "").replace(/\.$/, "")
  return number.toExponential(3).replace(/\.?0+e/, "e")
}

function formatAmount(value, code) {
  return groupThousands(fixedAmount(value, code)) + " " + code
}

// Plain, ungrouped digits for the clipboard so the result pastes into a
// spreadsheet or the calculator above.
function plain(value, code) {
  return fixedAmount(value, code)
}

function groupThousands(fixed) {
  var negative = fixed.charAt(0) === "-"
  var body = negative ? fixed.substring(1) : fixed
  var parts = body.split(".")
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, "\u2009")
  return (negative ? "-" : "") + parts.join(".")
}
