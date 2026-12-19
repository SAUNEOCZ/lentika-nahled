/* Náhled pro klienta: jednoduché okno s heslem.
   Chrání jen před náhodnými návštěvníky (heslo se ověřuje v prohlížeči).
   Na ostrém webu se tento soubor nepoužívá. */
(function () {
  var HASH = '8a19ab68dd3296c11b9c53df9458960f63462f19216c21234f7be53f14283ec4';
  var KEY = 'lentika-nahled';
  if (location.protocol === 'file:' || !window.crypto || !crypto.subtle) return;
  try { if (localStorage.getItem(KEY) === HASH) return; } catch (e) {}
  var root = document.documentElement;
  root.classList.add('locked');
  var css = document.createElement('style');
  css.textContent = 'html.locked body>:not(#gate){display:none!important}html.locked{overflow:hidden}' +
    '#gate{position:fixed;inset:0;z-index:999;display:grid;place-items:center;padding:24px;background:#fbf8fb;font-family:"Baloo 2",Nunito,system-ui,sans-serif;color:#003A50;overflow:hidden}' +
    '#gate::before{content:"";position:absolute;inset:-12%;filter:blur(40px);opacity:.55;background:radial-gradient(circle at 12% 20%,#C3007A 0 120px,transparent 121px),radial-gradient(circle at 88% 14%,#68A7DD 0 130px,transparent 131px),radial-gradient(circle at 82% 86%,#A0BF38 0 100px,transparent 101px),radial-gradient(circle at 16% 84%,#E6B041 0 90px,transparent 91px)}' +
    '#gate form{position:relative;width:min(400px,100%);background:rgba(255,255,255,.8);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border-radius:28px;padding:34px 30px;box-shadow:0 30px 60px -30px rgba(0,40,70,.45);text-align:center}' +
    '#gate .lg{font-weight:700;font-size:44px;line-height:1;letter-spacing:-.5px}#gate .lg i{font-style:normal;color:#C3007A}' +
    '#gate p{font-family:Nunito,system-ui,sans-serif;font-size:16px;color:#4a6470;margin:12px 0 22px}' +
    '#gate input{width:100%;box-sizing:border-box;height:52px;border-radius:999px;border:2px solid #dfe8ed;padding:0 20px;font:600 18px Nunito,system-ui,sans-serif;color:#003A50;background:#fff;text-align:center}' +
    '#gate input:focus{outline:none;border-color:#C3007A}' +
    '#gate button{margin-top:12px;width:100%;height:52px;border:0;border-radius:999px;background:#C3007A;color:#fff;font:600 19px "Baloo 2",Nunito,sans-serif;cursor:pointer}' +
    '#gate .err{min-height:22px;margin:10px 0 0;font-size:15px;color:#C3007A}' +
    '#gate.shake form{animation:gsh .4s}@keyframes gsh{25%{transform:translateX(-8px)}50%{transform:translateX(8px)}75%{transform:translateX(-4px)}}';
  document.head.appendChild(css);
  function build() {
    var g = document.createElement('div');
    g.id = 'gate';
    g.innerHTML = '<form><div class="lg">Lenti<i>-</i>ka</div><p>Náhled nového webu. Zadejte prosím heslo, které jste dostali.</p>' +
      '<label for="gate-pw" style="position:absolute;left:-999px">Heslo</label><input id="gate-pw" type="password" autocomplete="current-password" placeholder="Heslo" required>' +
      '<button type="submit">Zobrazit web</button><div class="err" role="alert"></div></form>';
    document.body.appendChild(g);
    var f = g.querySelector('form'), inp = g.querySelector('input'), err = g.querySelector('.err');
    inp.focus();
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      crypto.subtle.digest('SHA-256', new TextEncoder().encode(inp.value.trim().toLowerCase())).then(function (buf) {
        var h = Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
        if (h === HASH) {
          try { localStorage.setItem(KEY, HASH); } catch (x) {}
          g.remove(); root.classList.remove('locked');
          window.dispatchEvent(new Event('resize'));
        } else {
          err.textContent = 'Heslo nesedí, zkuste to znovu.';
          g.classList.remove('shake'); void g.offsetWidth; g.classList.add('shake');
          inp.select();
        }
      });
    });
  }
  if (document.body) build(); else document.addEventListener('DOMContentLoaded', build);
})();
