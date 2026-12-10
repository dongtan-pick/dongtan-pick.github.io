import dukpy, json, sys

base = "/workspace/repos/dongtan-pick"
data = open(base + "/assets/data.js", encoding="utf-8").read()
app = open(base + "/assets/app.js", encoding="utf-8").read()

harness = r"""
var window = {};
var document = {
  readyState: 'complete',
  _els: {},
  querySelector: function (sel) {
    if (!this._els[sel]) this._els[sel] = new El(sel);
    return this._els[sel];
  },
  querySelectorAll: function () { return []; },
  getElementById: function (id) { return new El('#' + id); },
  addEventListener: function () {},
  createElement: function () { return new El('created'); },
  head: { appendChild: function () {} },
  body: { appendChild: function () {}, removeChild: function () {} }
};
function El(sel) {
  this.sel = sel;
  this.innerHTML = '';
  this.textContent = '';
  this.value = '';
  this.href = '';
  this.style = {};
  this.dataset = {};
  this.classList = { add: function () {}, remove: function () {}, toggle: function () {} };
}
El.prototype.addEventListener = function () {};
El.prototype.closest = function () { return null; };
El.prototype.querySelector = function () { return new El('inner'); };
El.prototype.scrollIntoView = function () {};
El.prototype.focus = function () {};
El.prototype.blur = function () {};
El.prototype.select = function () {};

var navigator = { userAgent: 'smoketest', serviceWorker: { register: function () { return { catch: function () {} }; } } };
var location = { protocol: 'http:', hostname: 'example.github.io', search: '?notrack=1', hash: '', pathname: '/' };
var history = { replaceState: function () {} };
var localStorage = { getItem: function () { return null; }, setItem: function () {} };
function AbortController() { this.signal = {}; this.abort = function () {}; }
function fetch() { var o = { then: function () { return o; }, catch: function () { return o; } }; return o; }
if (!window.addEventListener) window.addEventListener = function () {};
window.matchMedia = function () { return { matches: false }; };
window.navigator = navigator;
if (typeof Array.from !== 'function') Array.from = function (a) { var r = []; for (var i = 0; i < a.length; i++) r.push(a[i]); return r; };
if (!Object.assign) Object.assign = function (t) { for (var i = 1; i < arguments.length; i++) { var s = arguments[i]; for (var k in s) if (Object.prototype.hasOwnProperty.call(s, k)) t[k] = s[k]; } return t; };
var setInterval = function () {};
var setTimeout = function () { return 0; };
var clearTimeout = function () {};
"""

probe = r"""
var D = window.DT;
var out = {
  homeNext: document.querySelector('#homeNext').innerHTML.length,
  gtxTiles: document.querySelector('#gtxTiles').innerHTML.length,
  ktx: document.querySelector('#ktxDests').innerHTML.length,
  transfer: document.querySelector('#transferList').innerHTML.length,
  busList: document.querySelector('#busList').innerHTML.length,
  busCount: document.querySelector('#busCount').textContent,
  spots: document.querySelector('#spotList').innerHTML.length,
  spotCount: document.querySelector('#spotCount').textContent,
  clinics: document.querySelector('#clinicList').innerHTML.length,
  benefits: document.querySelector('#benefitList').innerHTML.length,
  chips: document.querySelector('#busChips').innerHTML.length,
  summary: document.querySelector('#homeCounts').innerHTML.length,
  sources: document.querySelector('#sourceList').innerHTML.length,
  spotChips: document.querySelector('#spotChips').innerHTML.length,
  lifeChips: document.querySelector('#lifeChips').innerHTML.length,
  clock: document.querySelector('#gtxClock').textContent,
  sumCards: document.querySelector('#homeCounts').innerHTML.indexOf('data-go=\"food\"')
};
JSON.stringify(out)
"""

js = harness + "\n" + data + "\n" + app + "\n" + probe
try:
    res = dukpy.evaljs(js)
    print(res)
except Exception as e:
    print("ERR", repr(e)[:800])
