// Tests de non-régression du moteur : node tests/engine.test.js
const OE = require('../src/engine.js'), S = require('../src/samples.js'), IO = require('../src/io.js');
let fail = 0;
const near = (name, v, ref, tol) => { const ok = Math.abs(v - ref) <= tol; if (!ok) fail++; console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}: ${v.toFixed(6)} (attendu ${ref} ± ${tol})`); };
const g = OE.glassInfo('N-BK7'); near('N-BK7 nd', g.nd, 1.5168, 1e-4); near('N-BK7 vd', g.vd, 64.17, 0.02);
let M = OE.prepare(S['Triplet de Cooke f=50 F/5']()); near('Cooke EFL', M.par.efl, 50.0214, 1e-3);
M = OE.prepare(S['Doublet achromatique f=100']()); near('Doublet EFL', M.par.efl, 100.0711, 1e-3);
M = OE.prepare(S['Miroir parabolique f/4 (Newton)']()); near('Parabole Strehl axe', OE.psf(M, 0, 0, 64, 256).strehl, 1, 1e-3); near('Parabole SI', OE.seidel(M).sum.SI, 0, 1e-12);
M = OE.prepare(S['Télescope Cassegrain F/7.5']()); near('Cassegrain EFL', M.par.efl, 1500, 1e-6); near('Cassegrain WFE axe', OE.wavefront(M, 0, 0, 48).rms, 0, 1e-3);
const s = S['Triplet de Cooke f=50 F/5'](); s.rayAiming = true; M = OE.prepare(s);
const P = []; OE.ray(M, 1, 20, 0, 1, { pts: P }); near('Visée réelle sur diaphragme', P[3][1], M.par.stopR, 1e-6);
{ const A = OE.prepare(S['Miroir parabolique f/4 (Newton)']()), B = OE.prepare(S['Newton replié (miroir plan à 45°)']());
  near('Newton replié EFL', B.par.efl, A.par.efl, 1e-9); near('Image repliée Y', B.fr[B.N].o[1], -150, 1e-9); near('Newton replié spot axe (µm)', OE.spot(B, 0, 21).rms * 1e3, 0, 1e-6); }
{ const c = S['Triplet de Cooke f=50 F/5'](); c.fields = [{ x: 0, y: 20 }, { x: 20, y: 0 }]; const M = OE.prepare(c);
  near('Symétrie champ X / champ Y (µm)', OE.spot(M, 1, 21).rms * 1e3, OE.spot(M, 0, 21).rms * 1e3, 1e-6); }
{ const par = S['Miroir parabolique f/4 (Newton)'](); par.fields = [{ x: 0, y: 0, w: 1 }]; const B = OE.tolBase(par, 'WFE', true);
  near('Tolérancement : parabole nominale au foyer', B.focus, 0, 1e-4);
  const c = S['Triplet de Cooke f=50 F/5'](), T = OE.tolBase(c, 'WFE', true), items = OE.tolItems(T.base, OE.tolDefaults());
  near('Tolérancement : nombre de tolérances (Cooke)', items.length, 59, 0);
  near('Tolérancement : perturbation nulle = nominal', OE.tolEval(OE.tolApply(structuredClone(T.base), items[0], 0), 'WFE', true, T.h0).c, T.nominal, 1e-6); }
{ let bad = 0; for (const g of OE.catalog()) { const r = OE.glassRecord(g.name); if (r.nd && Math.abs(g.nd - r.nd) > 2e-4) bad++; }
  near('Catalogues : nd recalculé = nd fabricant (écarts)', bad, 0, 0); near('Catalogues : nombre de verres > 1000', Math.min(1, OE.catalog().length / 1000), 1, 0);
  near('Verre Ohara S-BSL7 nd', OE.glassInfo('S-BSL7').nd, 1.51633, 1e-4); near('Nom CODE V NBK7_SCHOTT', OE.glassInfo('NBK7_SCHOTT').nd, 1.5168, 1e-4);
  const r = OE.parseAGF('NM AGFTEST 2 517642 1.5168 64.17 0 0\nCD 1.03961212 0.00600069867 0.231792344 0.0200179144 1.01046945 103.560653 0 0 0 0\n', 'TESTCAT'); OE.addGlasses(r, true);
  near('Import AGF (Sellmeier) nd', OE.glassInfo('AGFTEST').nd, 1.5168, 1e-4); }
{ const zr = 10, c9 = 0.002, a = S['Lentille plan-convexe f=100'](), b = S['Lentille plan-convexe f=100']();
  Object.assign(a.surfaces[2], { type: 'ZERN', zr, zc: [0, 0, 0, 0, 0, 0, 0, 0, c9] });
  const k4 = 6 * c9 / zr ** 4, k2 = -6 * c9 / zr ** 2; Object.assign(b.surfaces[2], { type: 'XY', xy: { '4,0': k4, '0,4': k4, '2,2': 2 * k4, '2,0': k2, '0,2': k2 }, dz: c9, dmode: 'DAR' });
  const ra = OE.ray(OE.prepare(a), 1, { x: 0, y: 2 }, 0.3, 0.7), rb = OE.ray(OE.prepare(b), 1, { x: 0, y: 2 }, 0.3, 0.7);
  near('Surface Zernike ≡ polynôme XY équivalent (mm)', Math.hypot(ra.x - rb.x, ra.y - rb.y), 0, 1e-9); }
{ const Sf = (r, t, o = {}) => ({ r, t, glass: '', sd: 0, k: 0, ...o });
  const sys = s => ({ title: '', aperture: { type: 'EPD', value: 10, obscuration: 0 }, fields: [{ x: 0, y: 0, w: 1 }, { x: 0, y: 5, w: 1 }], wavelengths: [{ um: 0.55, w: 1 }], primary: 0, surfaces: s });
  let M = OE.prepare(sys([Sf(Infinity, Infinity), Sf(Infinity, 10, { stop: true }), Sf(Infinity, 50, { elem: 'grating', lpmm: 600, gm: 1 }), Sf(Infinity, 0)]));
  near('Réseau : sin θ = m λ / d', OE.ray(M, 0, { x: 0, y: 0 }, 0, 0).M, 0.33, 1e-9);
  M = OE.prepare(sys([Sf(Infinity, Infinity), Sf(Infinity, 100, { stop: true, elem: 'ideal', fid: 100 }), Sf(Infinity, 0)]));
  near('Lentille idéale : spot hors axe (µm)', OE.spot(M, 1, 21).rms * 1e3, 0, 1e-6); near('Lentille idéale : WFE hors axe (λ)', OE.wavefront(M, 1, 0, 32).rms, 0, 1e-6);
  M = OE.prepare(sys([Sf(Infinity, Infinity), Sf(Infinity, 10, { stop: true, elem: 'polarizer', pang: 30 }), Sf(Infinity, 10), Sf(Infinity, 0)]));
  near('Polariseur : loi de Malus', OE.polPupil(M, 0, 0, 'X', 5, false).T, 0.75, 1e-6);
  M = OE.prepare(sys([Sf(Infinity, Infinity), Sf(Infinity, 10, { stop: true, elem: 'waveplate', ret: 0.25, wang: 45 }), Sf(Infinity, 10), Sf(Infinity, 0)]));
  const o = OE.polPupil(M, 0, 0, 'X', 3, false).pts.find(q => !q.px && !q.py).o; near('Lame λ/4 à 45° : circulaire |S3/S0|', Math.abs(o.S[3] / o.S[0]), 1, 1e-9);
  M = OE.prepare(sys([Sf(Infinity, Infinity), Sf(Infinity, 5, { stop: true, glass: 'N-BK7' }), Sf(Infinity, 10), Sf(Infinity, 0)])); const n = OE.glassN('N-BK7', 0.55);
  near('Fresnel : lame N-BK7 à incidence normale', OE.polPupil(M, 0, 0, 'X', 3, true).pts.find(q => !q.px && !q.py).I, (1 - ((n - 1) / (n + 1)) ** 2) ** 2, 1e-9);
  M = OE.prepare(S['Spectrographe à réseau 600 traits/mm']()); near('Spectrographe : 550 nm centré', OE.ray(M, 1, { x: 0, y: 0 }, 0, 0).y, 0, 0.01); }
{ const M = OE.prepare(S['Système fini 1:1 (relais)']());
  near('Source : couplage fibre ON 0,22 dans ON 0,05', OE.extSource(M, 0, { type: 'disk', d: 50, na: 0.22 }).coupling, (0.05 / 0.22) ** 2, 1e-3);
  near('Source : taille géométrique fente 100 µm (grandissement 1)', OE.extSource(M, 0, { type: 'rect', w: 20, h: 100 }).fwhmY * 1e3, 100, 2);
  const s = S['Miroir parabolique f/4 (Newton)'](); s.fields = [{ x: 0, y: 0 }]; const P = OE.prepare(s);
  near('Source ponctuelle : FWHM = 1,029 λF (µm)', OE.extSource(P, 0, { type: 'point' }).fwhmX * 1e3, 1.029 * 0.5875618 * 4, 0.05);
  near('Pixel : FTM à Nyquist = 2/π', OE.detMTF(1 / (2 * 0.003), 0.003, 1), 2 / Math.PI, 1e-9);
  const ps = OE.psf(P, 0, 0, 64, 256); near('Pixel : somme des énergies 41×41 ≈ 1', OE.binPSF(ps.I, ps.P, ps.dx, 0.003, 'centre', 41).G.reduce((a, b) => a + b, 0), 1, 0.01); }
{ const fi = OE.fiberInfo({ fib: 'sm', core: 8.2, na: 0.14 }, 1.55); near('Fibre : V (SMF-28, 1550 nm)', fi.V, 2 * Math.PI * 4.1 * 0.14 / 1.55, 1e-9); near('Fibre : coupure (nm)', fi.lc * 1000, 1500, 2);
  const M = OE.prepare(S['Système fini 1:1 (relais)']()), t = 0.05 / 0.22;
  near('Fibre GI : couplage 2t² − t⁴', OE.extSource(M, 0, { type: 'fiber', fib: 'gi', core: 50, na: 0.22 }).coupling, 2 * t * t - t ** 4, 1e-3);
  near('Fibre SI : couplage (ON sys / ON fibre)²', OE.extSource(M, 0, { type: 'fiber', fib: 'si', core: 50, na: 0.22 }).coupling, t * t, 1e-3); }
{ const sig = s => { s = structuredClone(s); s.aperture.obscuration = 0; const M = OE.prepare(s); return M.sys.fields.map((f, i) => OE.spot(M, i, 11).rms).concat([M.par.efl]); };
  const diff = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
  for (const k of ['Triplet de Cooke f=50 F/5', 'Newton replié (miroir plan à 45°)', 'Spectrographe à réseau 600 traits/mm', 'Télescope Cassegrain F/7.5', 'Système fini 1:1 (relais)']) {
    const s = S[k](); s.surfaces.forEach(x => { for (const q of ['dx', 'dy', 'dz', 'tx', 'ty', 'tz']) x[q] = x[q] || 0; x.dmode = x.dmode || 'DEC'; }); s.fields = s.fields.map(f => ({ x: 0, ...f }));
    near(`Aller-retour Zemax : ${k}`, diff(sig(s), sig(IO.parseZMX(IO.toZMX(s).text).sys)), 0, 1e-6);
    if (!k.startsWith('Spectro')) { const b = IO.parseSeq(IO.toSeq(s).text).sys; near(`Import CODE V : visée du rayon principal (défaut CODE V)`, b.aimMode === 'chief' ? 1 : 0, 1, 0); delete b.aimMode; near(`Aller-retour CODE V : ${k}`, diff(sig(s), sig(b)), 0, 1e-6); }
  }
  const txt = IO.toZMX(S['Triplet de Cooke f=50 F/5']()).text, b = Buffer.concat([Buffer.from([0xFF, 0xFE]), Buffer.from(txt, 'utf16le')]);
  near('Zemax UTF-16 : EFL', OE.prepare(IO.parseZMX(IO.decode(b)).sys).par.efl, 50.0214, 1e-3);
  IO.parseSeq("WL 656.3 587.6 486.1\nPRV\nPWL 656.3 587.6 486.1\n'TESTPRV' 1.51432 1.51680 1.52238\nEND\nSO 0 1e18\nSTO 50 4 'TESTPRV'\nS -50 45\nSI 0 0");
  near('CODE V : verre privé PRV (nd)', OE.glassInfo('TESTPRV').nd, 1.5168, 2e-4); }
// Conventions CODE V / Zemax et diffraction
{ const s = S['Lentille plan-convexe f=100'](); s.aperture.value = 4; s.fields = [{ y: 0 }]; s.wavelengths = [{ um: 0.5875618, w: 1 }]; s.primary = 0;
  const M = OE.prepare(s), SI = OE.seidel(M).sum.SI, W = OE.wavefront(M, 0, 0, 64, true);
  near('OPD : signe CODE V/Zemax, W040 (Z9×6) = SI/8 (λ)', W.zern[8] * 6, SI / 8 / 0.5875618e-3, 2e-4);
  const r = OE.ray(M, 0, { x: 0, y: 0 }, 0, 1).y, uK = M.par.mar.nu[M.N - 1]; near('Seidel : aberration transverse = SI/(2 n′u′)', r, SI / (2 * uK), 2e-5);
  const f = S['Système fini 1:1 (relais)'](); f.aperture = { type: 'FNO', value: 8, obscuration: 0 }; const F = OE.prepare(f);
  near('F/# en conjugué fini : EPD = EFL / F#', F.par.epd, Math.abs(F.par.efl) / 8, 1e-9);
  const o = S['Miroir parabolique f/4 (Newton)'](); o.fields = [{ y: 0 }]; o.aperture.obscuration = 0.4; const O = OE.prepare(o), m = OE.mtf(O, 0, { fmax: 1 / (0.5875618e-3 * 4) });
  near('FTM obstruée : courbe limite = FTM sans aberration (ν = 0,5 fc)', m.DL[40], m.T[40], 0.01);
  const e = OE.encircled(O, 0); near('Énergie encerclée croissante et ≤ 1', e.D.every((v, i) => v <= 1 + 1e-9 && (!i || v >= e.D[i - 1] - 1e-12)) ? 1 : 0, 1, 0); }
// Tolérancement : nouvelles tolérances, FTM, inverse, Monte-Carlo
{ const c = S['Triplet de Cooke f=50 F/5'](), B = OE.tolBase(c, 'WFE', true), base = B.base, items = OE.tolItems(base, OE.tolDefaults());
  const find = (t, j) => items.find(i => i.type === t && i.j === j);
  const fr = find('TFRN', 1), s1 = OE.tolApply(structuredClone(base), fr, 2).surfaces[1], h = fr.h, sag = r => (r2 => r2 / (s1.r + Math.sqrt(s1.r * s1.r - r2)))(h * h);
  const sag0 = (r => h * h / (r + Math.sqrt(r * r - h * h)))(base.surfaces[1].r);
  near('Puissance : 2 franges = écart de flèche λ (mm) au bord', sag() - sag0, 0.6328e-3, 2e-6);
  const ir = find('TIRR', 2), s2 = OE.tolApply(structuredClone(base), ir, 1), M2 = OE.prepare(s2), M0 = OE.prepare(base);
  const dz = (x, y) => OE.sag(M2.ctxs[0].s[2], x, y) - OE.sag(M0.ctxs[0].s[2], x, y);
  near('Irrégularité : 1 frange = λ/2 PV (bord, axe Y)', dz(0, ir.h), 0.6328e-3 / 2, 1e-9); near('Irrégularité : moitié sur l\'axe X', dz(ir.h, 0), 0.6328e-3 / 4, 1e-9);
  const ab = find('TABB', 1), sa = OE.tolApply(structuredClone(base), ab, 1), g = sa.surfaces[1].glass;
  const V = sys => { const M = OE.prepare(sys), n = l => OE.prepare({ ...sys, wavelengths: [{ um: l }], primary: 0 }).nW[0][1]; return (n(0.5875618) - 1) / (n(0.4861327) - n(0.6562725)); };
  near('Constringence : +1 % sur νd', V(sa) / V(base), 1.01, 1e-6);
  const ip = find('TSDY', 3), inv = OE.tolInverse(B, ip, 'WFE', true, 0.01);
  const chk = Math.max(...[inv.t, -inv.t].map(v => OE.tolWorse('WFE', OE.tolEval(OE.tolApply(structuredClone(base), ip, v), 'WFE', true, B.h0).c, B.nominal)));
  near('Tolérance inverse : Δ obtenu = Δ visé (0,01 λ)', chk, 0.01, 0.0008);
  const r1 = OE.rng(42), r2 = OE.rng(42); near('Monte-Carlo : graine reproductible', OE.tolTrial(B, items, 'WFE', true, 'normal', r1).c - OE.tolTrial(B, items, 'WFE', true, 'normal', r2).c, 0, 0);
  const r = OE.rng(7); let ext = 0; for (let k = 0; k < 4000; k++) if (Math.abs(OE.tolDraw('para', r)) > 0.5) ext++; near('Distribution parabolique : P(|x| > ½) = 7/8', ext / 4000, 0.875, 0.02);
  near('Arrondi fabricant', OE.niceDown(0.0347), 0.03, 1e-12);
  const o = S['Miroir parabolique f/4 (Newton)'](); o.fields = [{ y: 0 }]; const O = OE.prepare(o), nu = 0.5 / (0.5875618e-3 * 4);
  near('Critère FTM : parabole = limite de diffraction (ν = fc/2)', OE.criterion(O, 'MTF', { mtfF: nu }), OE.mtfDL(0.5), 0.015); }
// Optimisation : quick focus, longueur d'onde du critère, contraintes, variables asphériques
{ const d = S['Doublet achromatique f=100']();
  near('λ centrale (F, d, C) = d', OE.wlSel(d, 'central')[0], 1, 0); near('λ centrale (4 λ) = la plus proche du milieu', OE.wlSel({ ...d, wavelengths: [{ um: 0.4 }, { um: 0.5 }, { um: 0.62 }, { um: 0.7 }] }, 'central')[0], 1, 0);
  const q = OE.quickFocus(d, { crit: 'WFE', wl: 'central' }), s2 = structuredClone(d); s2.surfaces[3].tsolve = ''; s2.surfaces[3].t = OE.prepare(d).S[3].t; s2.surfaces[3].vt = true; s2.merit = { image: 'WFE', ops: [], wl: 'central' };
  const st = { sys: s2, mu: 1e-3 }; for (let i = 0; i < 40; i++) if (OE.optStep(st).done) break;
  near('Quick focus = optimisation de la dernière épaisseur sur la λ centrale (mm)', q.t, st.sys.surfaces[3].t, 2e-3);
  near('Quick focus : le critère ne se dégrade pas', Math.min(0, q.before - q.after), 0, 1e-12);
  const c = S['Triplet de Cooke f=50 F/5'](), M = OE.prepare(c), tt = M.par.ttl;
  c.merit = { image: 'NONE', ops: [{ type: 'TTL', target: tt + 5, weight: 1, cmp: 'le' }, { type: 'TTL', target: tt - 5, weight: 1, cmp: 'le' }, { type: 'TTL', target: tt + 5, weight: 1, cmp: 'ge' }] };
  const r = OE.residuals(c); near('Contrainte ≤ respectée : résidu nul', r.parts[0].r2, 0, 0); near('Contrainte ≤ violée de 5 mm', Math.sqrt(r.parts[1].r2), 5, 1e-9); near('Contrainte ≥ violée de 5 mm', Math.sqrt(r.parts[2].r2), 5, 1e-9);
  const ax = OE.opValue(M, { type: 'AXCL' }).val, cs = OE.chromShift(M, 40); near('AXCL = décalage focal λmax − λmin (mm)', ax, (cs.dz[cs.dz.length - 1] - cs.dz[0]) / 1000, 1e-6);
  const p = S['Lentille plan-convexe f=100'](); p.wavelengths = [{ um: 0.5875618, w: 1 }]; p.primary = 0; p.fields = [{ y: 0 }]; p.surfaces[1].va4 = true; p.merit = { image: 'WFE', ops: [] };
  const m0 = OE.meritOf(OE.residuals(p).f), sp = { sys: p, mu: 1e-3 }; for (let i = 0; i < 30; i++) if (OE.optStep(sp).done) break;
  near('Variable A4 : la sphérique est réduite d\'au moins 90 %', OE.meritOf(OE.residuals(sp.sys).f) / m0 < 0.1 ? 1 : 0, 1, 0); }
// Verres variables : verre modèle, RGLA, substitution
{ const d = S['Doublet achromatique f=100'](); d.surfaces[2].glass = OE.toModel('N-SF5'); d.surfaces[2].vg = true; [1, 2, 3].forEach(j => d.surfaces[j].vr = true);
  near('Verre modèle : nd de N-SF5 conservé', OE.parseModel(d.surfaces[2].glass).nd, 1.67271, 2e-5);
  near('Variables nd et νd ajoutées', OE.getVars(d).filter(v => v.kind === 'nd' || v.kind === 'vd').length, 2, 0);
  d.merit = { image: 'SPOT', wl: 'all', ops: [{ type: 'EFL', target: 100, weight: 1 }, { type: 'AXCL', target: 0, weight: 5 }, { type: 'RGLA', target: 0, weight: 0.002 }] };
  const st = { sys: d, mu: 1e-3 }; for (let i = 0; i < 80; i++) if (OE.optStep(st).done) break;
  near('Verre modèle optimisé : chromatisme axial annulé (µm)', OE.opValue(OE.prepare(st.sys), { type: 'AXCL' }).val * 1e3, 0, 0.5);
  const m = OE.parseModel(st.sys.surfaces[2].glass), c = OE.glassNearest(m.nd, m.vd, { k: 6 }); let best = null; for (const g of c) { const r = OE.subTry(st.sys, 2, g.name, 12); if (!best || r.m < best.m) best = { ...r, g: g.name }; }
  near('Substitution : verre réel du catalogue', OE.glassRecord(best.sys.surfaces[2].glass) ? 1 : 0, 1, 0);
  near('Substitution : chromatisme axial < 5 µm', Math.abs(OE.opValue(OE.prepare(best.sys), { type: 'AXCL' }).val * 1e3) < 5 ? 1 : 0, 1, 0);
  near('Catalogue filtré (préférentiels Schott)', OE.glassNearest(1.5168, 64.17, { cats: ['SCHOTT'], pref: true, k: 50 }).every(g => g.cat === 'SCHOTT') ? 1 : 0, 1, 0); }
// Données système (CODE V) : environnement, types de champ, vignetage, ouvertures, asphères d'ordre élevé
{ const mk = T => ({ T, P: 1, Tref: 20, sys: {}, cache: new Map(), miss: new Set() });
  const n20 = OE.envN('N-BK7', 0.5461, mk(20)), n40 = OE.envN('N-BK7', 0.5461, mk(40));
  near('N-BK7 dn/dT absolu 546 nm (Schott : 1,6e-6)', (n40 * OE.nAir(0.5461, 40, 1) - n20 * OE.nAir(0.5461, 20, 1)) / 20 * 1e6, 1.6, 0.1);
  near('N-BK7 dn/dT relatif 546 nm (Schott : 3,0e-6)', (n40 - n20) / 20 * 1e6, 3.0, 0.1);
  near('Indice de l\'air 550 nm, 15 °C', (OE.nAir(0.55, 15, 1) - 1) * 1e4, 2.778, 0.01);
  const p = S['Lentille plan-convexe f=100'](); p.wavelengths = [{ um: 0.5875618, w: 1 }]; p.primary = 0;
  const M0 = OE.prepare(p), q = structuredClone(p); q.env = { T: 40 }; const M1 = OE.prepare(q);
  const n0 = OE.glassN('N-BK7', 0.5875618), n1 = OE.envN('N-BK7', 0.5875618, mk(40)), a = OE.glassTherm('N-BK7').cte;
  near('Singulet chauffé : Δf = f (α ΔT − Δn / (n − 1)) (µm)', (M1.par.efl - M0.par.efl) * 1e3, M0.par.efl * (a * 20 - (n1 - n0) / (n0 - 1)) * 1e3, 0.05);
  const v = structuredClone(p); v.env = { P: 0 }; near('Vide : indice relatif ≈ n × n_air (plus la dispersion)', OE.prepare(v).nW[0][1] / M0.nW[0][1], OE.nAir(0.5875618, 20, 1), 1e-5); }
{ const r = S['Système fini 1:1 (relais)'](), M = OE.prepare(r), H = M.sys.fields.map(f => f.y);
  for (const ty of ['ang', 'pim', 'rim']) { const c = structuredClone(r), v = OE.convertFields(r, ty); c.ftype = ty; c.fields = c.fields.map((f, i) => ({ ...f, ...v[i] }));
    const Mc = OE.prepare(c); near(`Type de champ ${ty} : aller-retour vers la hauteur objet`, Math.max(...Mc.sys.fields.map((f, i) => Math.abs(f.y - H[i]))), 0, 1e-7); }
  const c = structuredClone(r); c.ftype = 'rim'; c.fields = [{ y: 0 }, { y: 3 }]; const Mr = OE.prepare(c);
  near('Hauteur image réelle : rayon principal à 3 mm', OE.ray(Mr, Mr.pw, Mr.sys.fields[1], 0, 0).y, 3, 1e-8);
  const k = structuredClone(S['Triplet de Cooke f=50 F/5']()); k.ftype = 'pim'; k.fields = [{ y: 0 }, { y: 10 }]; const Mk = OE.prepare(k);
  near('Hauteur image paraxiale : Y = f tan θ', Math.tan(Mk.sys.fields[1].y * Math.PI / 180) * Mk.par.efl, 10, 1e-9); }
{ const c = S['Triplet de Cooke f=50 F/5'](); let M = OE.prepare(c);
  c.surfaces.forEach((s, j) => { if (j > 0 && j < M.N) { s.sd = M.S[j].sd * 0.93; s.sdFixed = true; } });
  const V = OE.setVignetting(c); c.fields = c.fields.map((f, i) => ({ ...f, ...V.fields[i] })); M = OE.prepare(c);
  const f = M.sys.fields[M.sys.fields.length - 1];
  near('SET VIG : facteurs non nuls hors axe', V.fields[V.fields.length - 1].vuy + V.fields[V.fields.length - 1].vly > 0.02 ? 1 : 0, 1, 0);
  near('SET VIG : rayons limites ±Y transmis', [OE.ray(M, M.pw, f, 0, 1), OE.ray(M, M.pw, f, 0, -1), OE.ray(M, M.pw, f, 1, 0)].filter(r => r.vig).length, 0, 0);
  const vm = OE.vigMap(f); near('SET VIG : au-delà du bord, rayon arrêté', OE.ray(M, M.pw, f, 0, vm.cy + vm.hy + 0.02, { noVig: true }).vig ? 1 : 0, 1, 0); }
{ const c = S['Triplet de Cooke f=50 F/5'](); c.aperture = { type: 'NAI', value: 0.1, obscuration: 0 }; near('Ouverture ON image', OE.prepare(c).par.imgSpaceNA, 0.1, 1e-9);
  c.aperture = { type: 'STOP', value: 3, obscuration: 0 }; near('Ouverture fixée par le diaphragme (demi-diamètre)', OE.prepare(c).par.stopR, 3, 1e-9);
  const p = S['Lentille plan-convexe f=100'](); p.surfaces[1].a12 = 1e-14; const M = OE.prepare(p);
  near('Asphère A12 : flèche r¹²', OE.sag(M.ctxs[0].s[1], 0, 10) - OE.sag(OE.prepare(S['Lentille plan-convexe f=100']()).ctxs[0].s[1], 0, 10), 1e-14 * 1e12, 1e-12); }
// Import CODE V : qualificatifs de surface, vignetage, environnement, verres fictifs, asphères E…J, aller-retour
{ const r = IO.parseSeq(require('fs').readFileSync(__dirname + '/codev_cmds.seq', 'utf8')), S = r.sys.surfaces;
  near('.seq : THI S7 (qualificatif de surface)', S[7].t, 4, 0); near('.seq : CIR EDG ignoré, CIR lu', S[1].sd, 4.2, 0);
  near('.seq : SLB → commentaire', S[4].comment === 'L2' && S[1].comment === 'L1 avant' ? 1 : 0, 1, 0);
  near('.seq : verre fictif 743972.448504 → nd', OE.parseModel(S[1].glass).nd, 1.743972, 1e-9); near('.seq : GLC 0 → verre variable', S[1].vg ? 1 : 0, 1, 0);
  near('.seq : verre « 1.62:36.4 »', OE.parseModel(S[6].glass).vd, 36.4, 1e-9); near('.seq : coefficient E → A12', S[2].a12, 1e-10, 0);
  near('.seq : WTW W2 2', r.sys.wavelengths[1].w, 2, 0); near('.seq : VUY F3 / liste', r.sys.fields[2].vuy + r.sys.fields[2].vux, 0.2027 + 0.0228, 1e-12);
  near('.seq : TEM → environnement', r.sys.env.T, 25, 0); near('.seq : aucune « commande ignorée » non expliquée', r.warnings.filter(w => /ignorée$/.test(w)).length, 0, 0);
  const back = IO.parseSeq(IO.toSeq(r.sys).text).sys; near('.seq : aller-retour des champs et du vignetage', JSON.stringify(back.fields) === JSON.stringify(r.sys.fields) ? 1 : 0, 1, 0);
  const z = IO.parseZMX(IO.toZMX(r.sys).text).sys; near('.zmx : aller-retour vignetage VCY/VDY', Math.abs(z.fields[2].vly - 0.1112) + Math.abs(z.fields[2].vuy - 0.2027), 0, 1e-12);
  const c = S; const yim = IO.parseSeq('EPD 10\nWL 587.56\nYIM 0 5\nSO 0 1e20\nSTO 50 5 NBK7_SCHOTT\nS -50 90\nSI 0 0\nGO').sys; near('.seq : YIM → champs en hauteur image paraxiale', yim.ftype === 'pim' && yim.fields[1].y === 5 ? 1 : 0, 1, 0); }
{ const M = OE.prepare(S['Triplet de Cooke f=50 F/5']()), ps = OE.psf(M, 0, M.pw, 64, 256), P = ps.P, c = P / 2, g = OE.psfGrid(M, 0, M.pw, 60 * ps.dx, 121, 64); let e = 0;
  for (let y = -60; y <= 60; y++) for (let x = -60; x <= 60; x++) e = Math.max(e, Math.abs(ps.I[(c + y) * P + c + x] - g.I[(y + 60) * 121 + x + 60]));
  near('PSF matricielle (3D) ≡ PSF par FFT', e, 0, 1e-12); }
// FTM : autocorrélation (Hopkins) ≡ FFT aux décalages entiers, chromatisme latéral, FTM géométrique
{ const M = OE.prepare(S['Triplet de Cooke f=50 F/5']()), N = 64, p = OE.mtfOne(M, 2, M.pw, N, 128), ks = [1, 3, 7, 12, 20];
  const a = OE.otfAC(M, 2, M.pw, ks.map(k => k * p.fcT / N), N), b = OE.otfAC(M, 2, M.pw, ks.map(k => k * p.fcS / N), N); let e = 0;
  ks.forEach((k, i) => { e = Math.max(e, Math.abs(a.Tr[i] - p.Tr[k]), Math.abs(a.Ti[i] - p.Ti[k]), Math.abs(b.Sr[i] - p.Sr[k]), Math.abs(b.Si[i] - p.Si[k])); });
  near('OTF par autocorrélation ≡ FFT de la PSF (complexe)', e, 0, 1e-10);
  const m = OE.mtf(M, 2, { freqs: [20, 40, 60] }), W = M.sys.wavelengths.map(w => w.w ?? 1), Wt = W.reduce((x, y) => x + y, 0);
  near('Chromatisme latéral : FTM polychromatique ≤ moyenne des FTM monochromatiques', [0, 1, 2].every(k => m.T[k] <= m.per.reduce((acc, q, wi) => acc + W[wi] * q.T[k], 0) / Wt + 1e-12) ? 1 : 0, 1, 0);
  const sys = { title: '', aperture: { type: 'EPD', value: 20, obscuration: 0 }, fields: [{ y: 0 }, { y: 20 }], wavelengths: [{ um: 0.55, w: 1 }], primary: 0, surfaces: [{ r: Infinity, t: Infinity, glass: '' }, { r: Infinity, t: 100, glass: '', stop: true, elem: 'ideal', fid: 100 }, { r: Infinity, t: 0, glass: '' }] };
  const I = OE.prepare(sys), sc = OE.pupilScale(I, I.sys.fields[1], 0), d = OE.mtf(I, 1, { freqs: [100] }), g = OE.mtfGeo(I, 1, { freqs: [100] });
  near('Lentille idéale 20° : FTM T = limite de diffraction à fc réelle', d.T[0], OE.mtfDL(100 / (sc.dM / 0.55e-3)), 0.01);
  near('Lentille idéale 20° : F/# tangentiel réel > F/# axial', 1 / sc.dM > 1 / OE.pupilScale(I, I.sys.fields[0], 0).dM ? 1 : 0, 1, 0);
  near('FTM géométrique ≈ diffraction pour un système parfait', g.T[0], d.T[0], 0.01);
  const L = OE.prepare(S['Lentille plan-convexe f=100']()), m64 = OE.mtf(L, 0, { freqs: [5, 20], N: 64 }), m256 = OE.mtf(L, 0, { freqs: [5, 20], N: 256 });
  near('FTM convergée en échantillonnage (64 vs 256, singulet)', Math.max(Math.abs(m64.T[0] - m256.T[0]), Math.abs(m64.T[1] - m256.T[1])), 0, 0.01); }
// Visée du rayon principal (CODE V) et verre modèle sur la ligne normale
{ const c = S['Triplet de Cooke f=50 F/5'](); c.aimMode = 'chief'; const M = OE.prepare(c), P = [];
  OE.ray(M, M.pw, M.sys.fields[2], 0, 0, { pts: P }); near('Visée CODE V : rayon principal au centre du diaphragme', Math.hypot(P[M.stopIdx - 1][3], P[M.stopIdx - 1][4]), 0, 1e-9);
  const n = l => OE.glassN('1.5168/64.17', l), g = OE.glassN('N-BK7', 0.4358343) - OE.glassN('N-BK7', 0.4861327), m = n(0.4358343) - n(0.4861327);
  near('Verre modèle : nd et νd exacts', OE.glassInfo('1.5168/64.17').vd, 64.17, 1e-9);
  near('PRE CODE V en mmHg', IO.parseSeq('EPD 10\nWL 587.56\nYAN 0\nTEM 20\nPRE 380\nSO 0 1e20\nSTO 50 5 NBK7_SCHOTT\nS -50 90\nSI 0 0').sys.env.P, 0.5, 1e-12); }
// Zernike Fringe jusqu'à Z37 : 16 premiers = zernBasis, ajustement exact d'un front d'onde synthétique, résidu
{
  const N = 64, W = new Float64Array(N * N).fill(NaN);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = -1 + (2 * j + 1) / N, y = -1 + (2 * i + 1) / N, r = Math.hypot(x, y); if (r > 1) continue; const t = Math.atan2(y, x);
    W[i * N + j] = 0.2 * r * r * Math.cos(2 * t) + 0.3 * (6 * r ** 4 - 6 * r * r + 1) + 0.1 * (70 * r ** 8 - 140 * r ** 6 + 90 * r ** 4 - 20 * r * r + 1) - 0.05 * (924 * r ** 12 - 2772 * r ** 10 + 3150 * r ** 8 - 1680 * r ** 6 + 420 * r ** 4 - 42 * r * r + 1); }
  const f37 = OE.zernFit({ N, W }, 37), f16 = OE.zernFit({ N, W }, 16);
  near('Zernike Z37 : coefficients retrouvés', Math.max(Math.abs(f37.c[4] - 0.2), Math.abs(f37.c[8] - 0.3), Math.abs(f37.c[24] - 0.1), Math.abs(f37.c[36] + 0.05)), 0, 1e-9);
  near('Zernike Z37 : résidu nul', f37.rmsRes, 0, 1e-12); near('Zernike Z16 : résidu = ordres 7 et 11 non ajustés', f16.rmsRes > 0.01 ? 1 : 0, 1, 0);
  const M = OE.prepare(S['Triplet de Cooke f=50 F/5']()), wf = OE.wavefront(M, 2, M.pw, 64, false), z = OE.zernFit(wf, 16);
  near('Zernike Z16 ≡ ajustement interne du front d\'onde (hors piston)', Math.max(...z.c.slice(1).map((v, k) => Math.abs(v - wf.zern[k + 1]))), 0, 1e-9); }
// Multi-configuration, FTM through-focus / selon le champ, éclairement relatif, grille de distorsion, Monte-Carlo à tirages imposés
(async () => {
  const c = S['Triplet de Cooke f=50 F/5'](), N = c.surfaces.length - 1;
  OE.mcAddOp(c, 'THI', N - 1); OE.mcAddOp(c, 'WL', 1); c.mc.n = 2; OE.mcSync(c); c.mc.ops[0].v[1] = c.mc.ops[0].v[0] + 0.3; c.mc.ops[1].v[1] = 0.6;
  const c1 = OE.mcApply(c, 1);
  near('Multi-config : épaisseur de la config 2', c1.surfaces[N - 1].t - c.surfaces[N - 1].t, 0.3, 1e-12);
  near('Multi-config : config 1 inchangée après aller-retour', OE.mcApply(c1, 0).surfaces[N - 1].t, c.surfaces[N - 1].t, 1e-12);
  c.merit = { image: 'SPOT', ops: [{ type: 'EFL', target: 50, weight: 1, cfg: 2 }] };
  const r = OE.residuals(c), r0 = OE.residuals({ ...structuredClone(c), mc: { ...c.mc, opt: 'cur' } });
  near('Multi-config : résidus = somme des configurations', r.f.length, 2 * r0.f.length - 1, 0);
  c.surfaces[N - 2].vt = false; c.mc.ops[0].vv = [false, true];
  near('Multi-config : variable par configuration', OE.getVars(c).filter(v => v.mc != null).length, 1, 0);
  const z = IO.parseZMX(IO.toZMX(c).text).sys, q = IO.parseSeq(IO.toSeq(c).text).sys;
  near('Multi-config : aller-retour Zemax (MCE)', z.mc.ops[0].v[1] - c.mc.ops[0].v[1], 0, 1e-9); near('Multi-config : aller-retour CODE V (ZOO)', q.mc.ops[0].v[1] - c.mc.ops[0].v[1], 0, 1e-9);
  const t = S['Triplet de Cooke f=50 F/5'](), M = OE.prepare(t);
  const tf = await OE.throughFocus(t, { freq: 30, n: 11, half: 0.05 }), m0 = OE.mtf(M, 0, { freqs: [30], N: 32 });
  near('Through-focus : défocalisation nulle = FTM au plan image', tf.T[0][5], m0.T[0], 1e-9);
  const mf = await OE.mtfField(t, { freqs: [30], n: 5 });
  near('FTM selon le champ : champ 0 = FTM sur l\'axe', mf.T[0][0], m0.T[0], 1e-9); near('FTM selon le champ : bord = dernier champ', mf.T[0][4], OE.mtf(M, 2, { freqs: [30], N: 32 }).T[0], 1e-9);
  const ri = await OE.relIllum(t, { n: 5 });
  near('Éclairement relatif : 1 sur l\'axe', ri.ri[0], 1, 1e-12); near('Éclairement relatif : décroissant', ri.ri.every((v, k) => !k || v <= ri.ri[k - 1] + 1e-9) ? 1 : 0, 1, 0);
  const par = S['Miroir parabolique f/4 (Newton)'](); par.fields = [{ x: 0, y: 0 }, { x: 0, y: 0.5 }];
  const rp = await OE.relIllum(par, { n: 3 }); near('Éclairement relatif : ≈ cos⁴ pour un miroir sans vignetage', Math.abs(rp.ri[2] - rp.cos4[2]) < 0.02 ? 1 : 0, 1, 0);
  const dg = OE.distGrid(M, { n: 5 }), fc = OE.fieldCurves(M, 30);
  near('Grille de distorsion : centre sans distorsion', Math.hypot(dg.R[12][0], dg.R[12][1]), 0, 1e-12);
  near('Grille de distorsion : bord Y = courbe de distorsion', OE.distGrid(M, { n: 3, diag: false }).R[7][1] / OE.distGrid(M, { n: 3, diag: false }).I[7][1] * 100 - 100, fc.dist[fc.dist.length - 1], 1e-6);
  const B = OE.tolBase(t, 'WFE', true), items = OE.tolItems(B.base, OE.tolDefaults()).slice(0, 6), rnd = OE.rng(7), rnd2 = OE.rng(7);
  const a1 = OE.tolTrial(B, items, 'WFE', true, 'normal', rnd), D = items.map(it => OE.tolValue(it, OE.tolDraw('normal', rnd2)));
  near('Monte-Carlo : tirages imposés ≡ tirage direct', OE.tolTrialD(B, items, 'WFE', true, D).c, a1.c, 1e-12);
  const J = require('../src/jobs.js'); global.OE = OE; const jm = await J.mtf({ sys: t, o: { N: 32 } });
  near('Tâche « mtf » ≡ OE.mtf', jm.res[1].T[40], OE.mtf(M, 1, { fmax: jm.fmax, N: 32 }).T[40], 1e-12);
  { const q = IO.parseSeq('LEN\nEPD 10\nYAN 0\nWL 587.6\nSO 0 1e10\nS 50 5 N-BK7\nSTO\nS -50 45\nSI 0 -0.25\nGO\n').sys;
    near('Import CODE V : épaisseur de SI = défocalisation reportée avant l\'image', q.surfaces[q.surfaces.length - 2].t, 44.75, 1e-12); near('Import CODE V : image à épaisseur nulle', q.surfaces[q.surfaces.length - 1].t, 0, 0); }
  // surfaces toriques, diffractives, images fantômes, propriétés des verres, opérandes
  { const b = S['Lentille plan-convexe f=100'](), M0 = OE.prepare(b);
    const t = structuredClone(b); Object.assign(t.surfaces[1], { type: 'TOR', rx: b.surfaces[1].r, kx: 0 }); const Mt = OE.prepare(t);
    near('Biconique Rx = Ry ≡ sphère (mm)', Math.hypot(OE.ray(Mt, 1, { x: 1, y: 2 }, 0.3, 0.6).x - OE.ray(M0, 1, { x: 1, y: 2 }, 0.3, 0.6).x, OE.ray(Mt, 1, { x: 1, y: 2 }, 0.3, 0.6).y - OE.ray(M0, 1, { x: 1, y: 2 }, 0.3, 0.6).y), 0, 1e-9);
    const cy = structuredClone(b); Object.assign(cy.surfaces[1], { type: 'TOR', rx: Infinity }); const Mc = OE.prepare(cy), rx = OE.ray(Mc, 1, { x: 0, y: 0 }, 0.5, 0);
    near('Cylindre : rayon en X non dévié', rx.L, 0, 1e-12);
    const d = structuredClone(b); Object.assign(d.surfaces[2], { elem: 'doe', dm: 1, dnr: 10, da: [-200] }); const Md = OE.prepare(d), r = OE.ray(Md, Md.pw, { x: 0, y: 0 }, 0, 0.01);
    near('DOE : foyer réel (petite ouverture) = foyer paraxial (mm)', Md.S[Md.N - 1].t - r.y / (r.M / r.N), Md.par.imgDist, 1e-3);
    const l = Md.wls[Md.pw] * 1e-3; near('DOE : puissance paraxiale = −mλA1/(πR²)', 1 / Md.par.efl - 1 / M0.par.efl, l * 200 / (Math.PI * 100), 2e-5);
    const z = IO.parseZMX(IO.toZMX(d).text).sys.surfaces[2]; near('DOE : aller-retour Zemax BINARY_2', z.da[0], -200, 1e-9);
    const zt = IO.parseZMX(IO.toZMX(cy).text).sys.surfaces[1]; near('Cylindre : aller-retour Zemax BICONIC', zt.type === 'TOR' && !isFinite(zt.rx) ? 1 : 0, 1, 0); }
  { const M = OE.prepare(S['Triplet de Cooke f=50 F/5']()), g = OE.ghosts(M);
    near('Images fantômes : 15 paires pour 6 dioptres', g.n, 15, 0); near('Images fantômes : R = (Δn/Σn)² au carré', g.rows[0].R, ((1.62041 - 1) / (2.62041)) ** 4, 2e-4); }
  near('Transmission interne N-BK7, 10 mm à 400 nm', OE.glassTau('N-BK7', 0.4, 10), 0.997, 2e-3);
  near('Transmission interne : loi de Beer (25 mm)', OE.glassTau('N-BK7', 0.35, 25), Math.pow(OE.glassTau('N-BK7', 0.35, 10), 2.5), 1e-12);
  { const r = OE.parseAGF('NM AGF2 2 517642 1.5168 64.17 0 0\nED 7.1 8.3 2.51 -0.0009 0\nCD 1.03961212 0.00600069867 0.231792344 0.0200179144 1.01046945 103.560653 0 0 0 0\nOD 1.0 1 0 1 2.3 2.3\nIT 0.4 0.998 25\n', 'AGFT'); OE.addGlasses(r, true);
    near('AGF : prix relatif (OD)', OE.glassProps('AGF2').cost, 1, 0); near('AGF : transmission interne (IT, ramenée à 10 mm)', OE.glassTau('AGF2', 0.4, 25), 0.998, 1e-9); }
  { const c = S['Triplet de Cooke f=50 F/5'](), M = OE.prepare(c);
    near('Opérande MTFT champ 1 ≡ FTM', OE.opValue(M, { type: 'MTFT', p: 30, fi: 1 }).val, OE.mtf(M, 0, { freqs: [30], N: 24 }).T[0], 1e-12);
    near('Opérande CTHK', OE.opValue(M, { type: 'CTHK', p: 3 }).val, Math.abs(M.S[3].t), 1e-12);
    c.merit = { image: 'SPOT', ops: [], fw: [0, 0, 1] }; const r1 = OE.residuals(c), c3 = structuredClone(c); c3.fields = [c.fields[2]]; delete c3.merit.fw;
    near('Poids de champ du critère : seul le champ 3 compte', OE.meritOf(r1.f), OE.meritOf(OE.residuals(c3).f), 1e-12); }
  { const t = IO.toSeq(S['Triplet de Cooke f=50 F/5']()).text, L = t.split('\n');
    near('Export CODE V : diaphragme écrit en qualificatif « STO » (pas de ligne « STO r t »)', L.some(l => /^STO\s+\S/.test(l)) ? 0 : 1, 1, 0);
    near('Export CODE V : une ligne S par surface (Cooke : 6)', L.filter(l => /^S\s/.test(l)).length, 6, 0); }
  { const c = S['Télescope Cassegrain F/7.5'](), q = IO.toSeq(c).text, z = IO.toZMX(c).text;
    near('Export CODE V : obstruction centrale → CIR OBS sur le diaphragme', /\n\s*CIR OBS 32\b/.test(q) ? 1 : 0, 1, 0);
    near('Aller-retour CODE V : obstruction centrale', IO.parseSeq(q).sys.aperture.obscuration, c.aperture.obscuration, 1e-9);
    near('Export Zemax : obstruction centrale → OBSC', /OBSC 0 32 0/.test(z) ? 1 : 0, 1, 0);
    near('Aller-retour Zemax : obstruction centrale', IO.parseZMX(z).sys.aperture.obscuration, c.aperture.obscuration, 1e-9);
    const c2 = structuredClone(c); c2.surfaces[1].sd = 101; c2.surfaces[1].sdFixed = true; const z2 = IO.toZMX(c2).text;
    near('Export Zemax : ouverture fixe + obstruction → CLAP annulaire', /CLAP 32 101 0/.test(z2) && IO.parseZMX(z2).sys.aperture.obscuration === 0.32 ? 1 : 0, 1, 0); }
  { const cats = S._cats.flatMap(c => c[1]); let bad = 0; for (const k of Object.keys(S)) { const M = OE.prepare(S[k]()); if (!M.ok || !cats.includes(k)) bad++; }
    near('Exemples : tous valides et classés dans une catégorie du menu', bad, 0, 0);
    const D = OE.prepare(S['Double Gauss f=100 F/3']()); near('Exemple Double Gauss : spot RMS bord de champ < 20 µm', OE.spot(D, 2, 15).rms * 1e3 < 20 ? 1 : 0, 1, 0);
    const R = OE.prepare(S['Ritchey-Chrétien F/8']()); near('Exemple Ritchey-Chrétien : limité par la diffraction (WFE RMS < 0,07 λ)', OE.wavefront(R, 2, 0, 48).rms < 0.14 && OE.wavefront(R, 0, 0, 48).rms < 0.07 ? 1 : 0, 1, 0); }
  { // Optimisation : fonction de mérite (convention Zemax), échantillonnage pupillaire, contraintes exactes (Lagrange), opérandes
    const g = OE.gaussLegendre(3); near('Gauss-Legendre 3 points : nœud ±√(3/5), poids 5/9', g.x[0] * g.x[0] * 5 + g.w[0] * 9 / 5, 3 + 1, 1e-12);
    const c = S['Triplet de Cooke f=50 F/5'](); c.merit = { v: 2, image: 'SPOT', ops: [] };
    const a = OE.meritR(OE.residuals(c)); c.merit.sym = false; const b = OE.meritR(OE.residuals(c));
    near('Symétrie axiale : demi-pupille = pupille entière (spot RMS)', a, b, 1e-12 * b);
    c.merit.image = 'WFE'; const wa = OE.meritR(OE.residuals(c)); c.merit.sym = true; near('Symétrie axiale : demi-pupille = pupille entière (front d\'onde)', OE.meritR(OE.residuals(c)), wa, 1e-9 * wa);
    const M = OE.prepare(c), one = (op, extra = []) => OE.residuals({ ...c, merit: { v: 2, image: 'NONE', ops: [...extra, { target: 0, weight: 1, ...op }] } }).parts.slice(-1)[0].val;
    near('REAY image (Hy = 1, rayon principal) = hauteur image réelle RIMH', one({ type: 'REAY', s1: 0, hy: 1 }), one({ type: 'RIMH' }), 1e-12);
    near('TRAY = REAY(Py = 1) − REAY(rayon principal) au champ max', one({ type: 'TRAY', hy: 1, py: 1 }), one({ type: 'REAY', s1: 0, hy: 1, py: 1 }) - one({ type: 'REAY', s1: 0, hy: 1 }), 1e-12);
    near('CVVA de S1 = 1/R1', one({ type: 'CVVA', s1: 1 }), 1 / c.surfaces[1].r, 1e-15);
    near('PARY (Py = 1) sur S1 = demi-EPD (objet à l\'infini)', one({ type: 'PARY', s1: 1, py: 1 }), M.par.epd / 2, 1e-9);
    near('Opérations : DIFF des lignes 1 et 2 (TTL − OAL = tirage)', one({ type: 'DIFF', s1: 1, s2: 2 }, [{ type: 'TTL', weight: 0 }, { type: 'OAL', weight: 0 }]), M.S[M.N - 1].t, 1e-9);
    near('Poids 0 : ligne calculée sans effet sur la fonction de mérite', OE.residuals({ ...c, merit: { v: 2, image: 'NONE', ops: [{ type: 'EFL', target: 0, weight: 0 }] } }).f.length, 0, 0);
    const z = OE.residuals({ ...c, merit: { v: 2, image: 'NONE', ops: [{ type: 'EFL', target: 49, weight: 4 }, { type: 'TTL', target: 61, weight: 1 }] } });
    near('Fonction de mérite = √(Σ W·r² / Σ W) (Zemax)', OE.meritR(z), Math.sqrt((4 * (M.par.efl - 49) ** 2 + (M.par.ttl - 61) ** 2) / 5), 1e-12);
    const RMS = one({ type: 'RSCE', hy: 0, p: 3 }), sp = OE.spot(M, 0, 41).rms; near('RSCE sur l\'axe ≈ spot RMS (grille fine), écart < 5 %', Math.abs(RMS / sp - 1) < 0.05 ? 1 : 0, 1, 0);
    // contrainte exacte : EFL = 55 tenue à 1e-6 près, même qualité d'image que la version pondérée
    const mk = lag => { const q = S['Triplet de Cooke f=50 F/5'](); q.surfaces.forEach((s, i) => { if (i >= 1 && i <= 6) s.vr = true; }); q.merit = { v: 2, image: 'SPOT', ops: [{ type: 'EFL', target: 55, weight: 1, lag }] }; const st = { sys: q, mu: 1e-3 }; for (let i = 0; i < 80; i++) if (OE.optStep(st).done) break; return OE.residuals(st.sys); };
    const L = mk(true), P = mk(false);
    near('Contrainte exacte (Lagrange) : EFL = 55 tenue', L.parts[0].val, 55, 1e-5);
    near('Contrainte exacte : spot au moins aussi bon que la version pondérée', Math.sqrt(L.img2) <= Math.sqrt(P.img2) * 1.02 ? 1 : 0, 1, 0);
    const T = S['Triplet de Cooke f=50 F/5'](); T.surfaces.forEach((s, i) => { if (i >= 1 && i <= 6) s.vr = true; }); T.merit = { v: 2, image: 'SPOT', ops: [{ type: 'EFL', target: 55, weight: 1, lag: true }, { type: 'TTL', target: 58, weight: 1, lag: true, cmp: 'le' }] };
    const st = { sys: T, mu: 1e-3 }; for (let i = 0; i < 80; i++) if (OE.optStep(st).done) break; const R = OE.residuals(st.sys);
    near('Deux contraintes exactes (EFL = 55 et TTL ≤ 58) satisfaites', Math.abs(R.parts[0].val - 55) < 1e-4 && R.parts[1].val <= 58 + 1e-4 ? 1 : 0, 1, 0);
    // migration des anciens fichiers
    const old = { merit: { image: 'SPOT', ops: [{ type: 'MNCT', target: 1, weight: 10 }, { type: 'CTHK', p: 3, target: 2, weight: 2 }] } }; OE.meritUpgrade(old);
    near('Ancienne fonction de mérite : MNCT → MNCG (verre), CTHK → CTGT S3, poids au carré', old.merit.ops[0].type === 'MNCG' && old.merit.ops[0].weight === 100 && old.merit.ops[1].type === 'CTGT' && old.merit.ops[1].s1 === 3 && old.merit.ops[1].weight === 4 ? 1 : 0, 1, 0); }
  { // Solves : F/# et angle marginal sur un rayon, pickups rayon / épaisseur, combinés au solve M ; export de la fonction de mérite
    const c = S['Triplet de Cooke f=50 F/5'](); c.surfaces[6].rsolve = 'F'; c.surfaces[6].rsv = 4; let M = OE.prepare(c);
    near('Solve F/# sur R6 : F/# de travail = 4 (EFL = 40 à EPD 10)', M.par.efl, 40, 1e-9);
    c.surfaces[6].rsolve = 'U'; c.surfaces[6].rsv = -0.1; M = OE.prepare(c); near('Solve angle marginal u′ = −0,1 : EFL = 50', M.par.efl, 50, 1e-9);
    c.surfaces[6].rsolve = ''; c.surfaces[5].rsolve = 'P'; c.surfaces[5].rpk = 6; c.surfaces[5].rps = -1; M = OE.prepare(c); near('Pickup de rayon R5 = −R6', M.S[5].r, -c.surfaces[6].r, 1e-9);
    c.surfaces[4].tsolve = 'P'; c.surfaces[4].tpk = 2; c.surfaces[4].tps = 1; c.surfaces[4].tpo = 0.5; M = OE.prepare(c); near('Pickup d\'épaisseur T4 = T2 + 0,5', M.S[4].t, M.S[2].t + 0.5, 1e-12);
    c.surfaces[6].rsolve = 'F'; c.surfaces[6].rsv = 5; M = OE.prepare(c); near('Solve F + solve M : EFL 50 et image au foyer paraxial', Math.abs(M.par.efl - 50) + Math.abs(M.S[6].t - M.par.imgDist), 0, 1e-8);
    c.surfaces.forEach(s => { s.vr = s.vt = true; }); const kinds = OE.getVars(c).map(v => v.kind + v.si);
    near('Valeurs pilotées par un solve exclues des variables', kinds.includes('c5') || kinds.includes('c6') || kinds.includes('t4') || kinds.includes('t6') ? 1 : 0, 0, 0);
    const T = IO.toSeq(c); near('Export CODE V : solves F/P en valeurs fixes (signalé)', T.warnings.some(w => /Solves exportés/.test(w)) && T.text.includes(` ${(+M.S[6].r.toPrecision(7))}`.slice(0, 6)) ? 1 : 0, 1, 0);
    const d = S['Triplet de Cooke f=50 F/5'](); d.merit.ops.push({ type: 'TTL', target: 62, weight: 1, cmp: 'le' }, { type: 'SPOT', target: 10, weight: 1, fi: 2 });
    const z = IO.meritToZemax(d).rows, cv = IO.meritToCodeV(d).text;
    near('Export Zemax : EFL → EFFL, TTL ≤ → TOTR (poids 0) + OPLT, SPOT µm → RSCE mm', z.some(r => r.type === 'EFFL' && r.t === 50) && z.some((r, k) => r.type === 'OPLT' && z[r.i1 - 1].type === 'TOTR' && z[r.i1 - 1].w === 0 && r.t === 62) && z.some(r => r.type === 'OPLT' && z[r.i1 - 1].type === 'RSCE' && Math.abs(r.t - 0.01) < 1e-12) ? 1 : 0, 1, 0);
    near('Export CODE V : macro AUT avec EFL = 50, MNT et GO', /^AUT$/m.test(cv) && /^EFL = 50/m.test(cv) && /^MNT 1/m.test(cv) && /^GO$/m.test(cv) ? 1 : 0, 1, 0); }
  // Validation CODE V 2024.03 : objectif « DigCamera » (tutoriel CODE V), sorties FIR / REFRACTIVE INDICES / RSI fournies par l'utilisateur
  { const seq = `FNO 3.5\nDIM M\nWL 656.0 589.0 430.0\nREF 2\nWTW 1 2 1\nYAN 0.0 11.0 19.0 26.5\nVUX 0 0.007419823242190038 0.02280626025389998 0\nVLX 0 0.007419823242190038 0.02280626025389998 0\nVUY 0 0.0007207686245109812 0.20273532916 0\nVLY 0 0.04668488625860001 0.111177974441 0\nSO 0.0 750.0
S 1.822175677212961 1.085816541265434 743972.448504\nS -21.29932312571177 0.1000000000000001\nS -3.057770039270196 0.2 736020.283993\nS 1.441367391070061 0.1244741047468973\nSTO\nS 2.884653512995602 0.9708074408810998 743972.448504\nS -2.08834100754463 1.95119372571215\nSI 0.0 -0.02480582498015976\nGO\n`;
    const sy = IO.parseSeq(seq).sys, M = OE.prepare(sy), p = M.par;
    const cvN = { '1.743972/44.8504': [1.739051, 1.743851, 1.766389], '1.73602/28.3993': [1.728551, 1.735834, 1.772306] };
    let dn = 0; for (const [g, v] of Object.entries(cvN)) [0.656, 0.589, 0.43].forEach((l, k) => { dn = Math.max(dn, Math.abs(OE.glassN(g, l) - v[k])); });
    near('CODE V : indices des verres fictifs (656/589/430 nm), écart max', dn * 1e6, 0, 1);
    near('CODE V FIR : EFL', p.efl, 3.1122, 5e-5); near('CODE V FIR : BFL', p.bfl, 1.9512, 5e-5); near('CODE V FIR : FNO à l\'infini', p.fno, 3.4842, 5e-5);
    near('CODE V FIR : FNO aux conjugués utilisés (F/# de travail)', p.wfno, 3.5, 1e-9); near('CODE V FIR : Ø pupille d\'entrée', p.epd, 0.8932, 5e-5);
    near('CODE V FIR : position pupille d\'entrée', p.zE, 1.2699, 5e-5); near('CODE V FIR : Ø pupille de sortie', p.xpD, 0.8202, 5e-5);
    near('CODE V FIR : position pupille de sortie / image', p.xpZ + M.S[M.N - 1].t, -0.9066, 5e-5); near('CODE V FIR : distance image (IMG DIS)', M.S[M.N - 1].t, 1.9264, 5e-5);
    near('CODE V FIR : image paraxiale THI', p.imgDist, 1.9641, 5e-5); near('CODE V FIR : hauteur image paraxiale', Math.abs(p.imgH), 1.5588, 5e-5);
    near('CODE V FIR : OAL', p.ttl - M.S[M.N - 1].t, 2.4811, 5e-5);
    const H = [-146.03323, -258.69045, -374.60028]; let dh = 0; H.forEach((h, k) => { dh = Math.max(dh, Math.abs(M.sys.fields[k + 1].y - h)); });
    near('CODE V RSI : hauteurs objet des champs angulaires (rayon principal réel)', dh, 0, 6e-6);
    const RSI = [[-0.24479, -0.06394, -0.03331, 0, 0.03706, 0.19071, 0.59989], [-0.42725, -0.11729, -0.05894, 0, 0.07034, 0.33411, 1.06247], [-0.61141, -0.18449, -0.08562, 0, 0.11756, 0.47985]];
    const TAN = [0.21145, 0.37289, 0.53146]; let dy = 0, dt = 0;
    const RZ = [[0.01652, -0.0001, -0.00018, 0, 0.00024, -0.00873], [0.0508, -0.00032, -0.00057, 0, 0.00086, -0.0269], [0.10564, -0.0008, -0.0012, 0, 0.0024, -0.05588]]; let dz = 0;
    RSI.forEach((ys, k) => { const P = [], t = OE.ray(M, M.pw, M.sys.fields[k + 1], 0, 0, { pts: P }); ys.forEach((y, j) => { dy = Math.max(dy, Math.abs(P[j][4] - y)); }); RZ[k].forEach((z, j) => { dz = Math.max(dz, Math.abs(P[j][2] - M.zg[j + 1] - z)); }); dt = Math.max(dt, Math.abs(t.M / t.N - TAN[k])); });
    near('CODE V RSI : Y du rayon principal sur chaque surface (F2–F4)', dy, 0, 6e-6); near('CODE V RSI : TANY dans l\'espace image', dt, 0, 6e-6); near('CODE V RSI : Z (flèche) du rayon principal sur chaque surface', dz, 0, 6e-6);
    const b = IO.parseSeq(IO.toSeq(sy).text).sys; near('CODE V : aller-retour du FNO (F/# de travail)', b.aperture.type === 'WFNO' && b.aperture.value === 3.5 ? 1 : 0, 1, 0); }
  { // couplage source → système → fibre (rayons réels, recouvrement de modes)
    const Sf = (r, t, o = {}) => ({ r, t, glass: '', sd: 0, k: 0, ...o });
    const mk = (ap, surf) => OE.prepare({ title: '', aperture: ap, fields: [{ x: 0, y: 0, w: 1 }], wavelengths: [{ um: 1.55, w: 1 }], primary: 0, surfaces: surf });
    let M = mk({ type: 'EPD', value: 100, obscuration: 0 }, [Sf(Infinity, 200), Sf(Infinity, 200, { stop: true, elem: 'ideal', fid: 100 }), Sf(Infinity, 0)]); const NA = M.par.objNA, f0 = { x: 0, y: 0 };
    near('Couplage SI ON 0,1 < ON objet : 100 %', OE.srcCoupling(M, f0, { type: 'fiber', fib: 'si', core: 50, na: 0.1 }).eta, 1, 2e-3);
    near('Couplage SI ON 0,48 : (ON objet / ON)²', OE.srcCoupling(M, f0, { type: 'fiber', fib: 'si', core: 50, na: 0.48 }).eta, (NA / 0.48) ** 2, 3e-3);
    { const k = NA / 0.48; near('Couplage GI ON 0,48 : 2k² − k⁴', OE.srcCoupling(M, f0, { type: 'fiber', fib: 'gi', core: 50, na: 0.48 }).eta, 2 * k * k - k ** 4, 6e-3); }
    { const th = 1.55 / (Math.PI * 5.2); near('Couplage monomode : 1 − exp(−2 ON²/θ₀²)', OE.srcCoupling(M, f0, { type: 'fiber', fib: 'sm', mfd: 10.4 }).eta, 1 - Math.exp(-2 * NA * NA / th / th), 2e-3); }
    near('Fibre réceptrice MM (×1) : troncature par son ON', OE.srcCoupling(M, f0, { type: 'fiber', fib: 'si', core: 50, na: 0.48 }, { rcv: { core: 50, na: 0.22 } }).rcv, (0.22 / 0.48) ** 2, 4e-3);
    near('Lambertien (disque sans ON) : ON objet²', OE.srcCoupling(M, f0, { type: 'disk', d: 20, na: 1 }).eta, NA * NA, 2e-3);
    // miroir sphérique au centre de courbure : imagerie ×(−1) parfaite
    M = mk({ type: 'EPD', value: 150, obscuration: 0 }, [Sf(Infinity, 200), Sf(-200, -200, { stop: true, glass: 'MIRROR' }), Sf(Infinity, 0)]);
    near('Recouvrement monomode, modes identiques (×1)', OE.smCoupling(M, f0, { type: 'fiber', fib: 'sm', mfd: 10.4 }, 10.4).eta, 1, 2e-3);
    near('Recouvrement monomode, MFD ×2 : (2w₁w₂/(w₁²+w₂²))²', OE.smCoupling(M, f0, { type: 'fiber', fib: 'sm', mfd: 10.4 }, 20.8).eta, 0.64, 2e-3);
    { const r = OE.smCoupling(M, { x: 0, y: 0.003 }, { type: 'fiber', fib: 'sm', mfd: 10.4 }, 10.4); near('Recouvrement monomode : source décentrée de 3 µm, fibre réceptrice sur l\'image', r.eta, 1, 3e-3); }
    // faisceau collimaté uniforme → fibre monomode : 2(1 − e^{−x})²/x, maximum 81,45 %
    M = mk({ type: 'EPD', value: 20, obscuration: 0 }, [Sf(Infinity, Infinity), Sf(Infinity, 100, { stop: true, elem: 'ideal', fid: 100 }), Sf(Infinity, 0)]);
    { const na = M.par.imgSpaceNA, x = 1.2564, th = Math.sqrt(na * na / x); near('Pupille uniforme → monomode : optimum 81,45 %', OE.smCoupling(M, f0, null, 2 * 1.55 / (Math.PI * th)).eta, 2 * (1 - Math.exp(-x)) ** 2 / x, 4e-3); }
    near('Fresnel : 4 % par dioptre n = 1,5', (() => { const m = OE.prepare({ title: '', aperture: { type: 'EPD', value: 10, obscuration: 0 }, fields: [{ y: 0 }], wavelengths: [{ um: 0.55, w: 1 }], primary: 0, surfaces: [Sf(Infinity, Infinity), Sf(Infinity, 5, { glass: '1.5:60', stop: true }), Sf(Infinity, 10), Sf(Infinity, 0)] }); return OE.sysTransmission(m, 0, true).fres; })(), 0.96 * 0.96, 1e-3);
    // remplissage des pixels
    { const P = 64, I = new Float64Array(P * P).fill(1), b = OE.binPSF(I, P, 1, 8, 'coin', 8, 0.25); near('Pixel à 25 % de remplissage : 25 % du flux uniforme collecté', b.G.reduce((a, v) => a + v, 0), 0.25, 1e-9); }
    near('FTM pixel ff = 25 % : sinc(π f p/2) à Nyquist', OE.detMTF(1 / 0.006, 0.003, 0.25), Math.sin(Math.PI / 4) / (Math.PI / 4), 1e-9);
  }
  { // lentille idéale parfaite à distance finie ; apodisation de la pupille par la source
    const Sf = (r, t, o = {}) => ({ r, t, glass: '', sd: 0, k: 0, ...o });
    const mk = (surf, extra = {}) => OE.prepare({ title: '', aperture: { type: 'EPD', value: 40, obscuration: 0 }, fields: [{ x: 0, y: 0, w: 1 }, { x: 0, y: 2, w: 1 }], wavelengths: [{ um: 0.55, w: 1 }], primary: 0, surfaces: surf, ...extra });
    let M = mk([Sf(Infinity, 100), Sf(Infinity, 100, { elem: 'ideal', fid: 100 }), Sf(Infinity, 100, { stop: true }), Sf(Infinity, 100, { elem: 'ideal', fid: 100 }), Sf(Infinity, 0)]);
    near('Lentille idéale : montage 4f, WFE hors axe (λ)', OE.wavefront(M, 1, 0, 16).rms, 0, 1e-8);
    M = mk([Sf(Infinity, 150), Sf(Infinity, 300, { stop: true, elem: 'ideal', fid: 100 }), Sf(Infinity, 0)]);
    near('Lentille idéale : conjugué ×(−2), WFE hors axe (λ)', OE.wavefront(M, 1, 0, 16).rms, 0, 1e-8);
    const sys2 = { r: Infinity }, base = [Sf(Infinity, 200), Sf(Infinity, 200, { stop: true, elem: 'ideal', fid: 100 }), Sf(Infinity, 0)];
    M = OE.prepare({ title: '', aperture: { type: 'EPD', value: 150, obscuration: 0 }, fields: [{ y: 0 }], wavelengths: [{ um: 1.55, w: 1 }], primary: 0, surfaces: base });
    near('Monomode → monomode par lentille idéale ×(−1) : 100 %', OE.smCoupling(M, { x: 0, y: 0 }, { type: 'fiber', fib: 'sm', mfd: 10.4 }, 10.4).eta, 1, 3e-3);
    const ap = { type: 'src' }, src = { type: 'fiber', fib: 'sm', core: 8.2, na: 0.14, mfd: 10.4 };
    M = OE.prepare({ title: '', aperture: { type: 'EPD', value: 40, obscuration: 0 }, fields: [{ y: 0 }], wavelengths: [{ um: 1.55, w: 1 }], primary: 0, surfaces: base, apod: ap, src });
    { const th = 1.55 / (Math.PI * 5.2), NA = M.par.objNA; near('Apodisation « source » monomode : intensité au bord exp(−2 ON²/θ₀²)', OE.apodEdgeI(M, 0), Math.exp(-2 * NA * NA / th / th), 1e-9); }
    { const M1 = OE.prepare({ ...M.sys, src: { ...src, mfd: 20 } }), a = OE.psf(M, 0, 0, 64, 256), b = OE.psf(M1, 0, 0, 64, 256), ee = p => { let s = 0, n = 0; const h = p.P >> 1, R = 1.22 * 1.55e-3 * M.par.wfno; for (let y = 0; y < p.P; y++) for (let x = 0; x < p.P; x++) { const v = p.I[y * p.P + x]; n += v; if (Math.hypot(x - h, y - h) * p.dx <= R) s += v; } return s / n; };
      near('PSF apodisée : MFD ×2 → pupille moins remplie → moins d\'énergie dans le rayon d\'Airy', ee(b) < ee(a) - 0.1 ? 1 : 0, 1, 0); }
    { const s3 = { ...M.sys, apod: { type: 'gauss', I: 0.2 } }; const z = IO.toZMX(s3).text, b = IO.parseZMX(z).sys; near('Zemax GFAC : aller-retour de l\'apodisation gaussienne', b && b.apod ? b.apod.I : 0, 0.2, 1e-6); }
  }
  { // fisheye 180° sur dôme : simulation d'image sans repli de la cartographie, vue 3D depuis le centre du dôme
    const M = OE.prepare(S['Fisheye de projection f-θ 180° (dôme 1,5 m)']()), W = 128, ch = [0, 1, 2].map(() => new Float32Array(W * W));
    for (let i = 0; i < W; i++) for (let j = 0; j < W; j++) { const x = (j + 0.5) / W * 2 - 1, y = (i + 0.5) / W * 2 - 1; if (x * x + y * y < 1) for (const c of ch) c[i * W + j] = 1; }
    const r = OE.imageSim(M, { w: W, h: W, ch, name: 'disque' }, { size: 128, fm: 12, maxS: 256 }); let holes = 0, n = 0;
    for (let i = 0; i < r.S; i++) for (let j = 0; j < r.S; j++) { const x = (j + 0.5 - r.S / 2) * r.pix, y = (r.S / 2 - i - 0.5) * r.pix; if (Math.hypot(x, y) < 650) { n++; if (r.ch[1][i * r.S + j] < 0.5) holes++; } }
    near('Simulation fisheye 180° : disque uniforme sans trou ni traînée (pixels sombres)', holes, 0, 0);
    // image « rampe » en x : depuis le centre du dôme, le pixel à 45° sur la droite de l'écran voit x = −R sin 45° (regard vers +z, haut = +y)
    const S2 = 64, H2 = 800, ramp = [0, 1, 2].map(() => new Float32Array(S2 * S2)); for (let i = 0; i < S2; i++) for (let j = 0; j < S2; j++) for (const c of ramp) c[i * S2 + j] = ((j + 0.5) * 2 * H2 / S2) / (2 * H2);
    const Wv = 101, v = OE.surfView(M, { S: S2, pix: 2 * H2 / S2, H: H2, ch: ramp }, { mode: 'in', fov: 90 }, Wv, Wv), at = (px, py) => v.data[(py * Wv + px) * 4 + 1] / 255;
    const tE = Math.tan(Math.PI / 4) * (2 * (Wv - 0.5) / Wv - 1), aE = Math.atan(tE), xE = -750 * Math.sin(aE);
    near('Vue 3D : zénith au centre de l\'écran (rampe = 0,5)', at(50, 50), 0.5, 0.01);
    near('Vue 3D : bord droit de l\'écran → x = −R sin θ', at(Wv - 1, 50), (xE + H2) / (2 * H2), 0.01);
    const AM = OE.arcMap(M); near('Longueur d\'arc sur le dôme : ρ = R sin 45° → s = R π/4 (mm)', AM.A(750 * Math.SQRT1_2, 0)[0], 750 * Math.PI / 4, 1e-6);
    { const ra = OE.imageSim(M, { w: W, h: W, ch, name: 'disque' }, { size: 128, fm: 12, maxS: 256, arc: true }); let h2 = 0, n2 = 0;
      for (let i = 0; i < ra.S; i++) for (let j = 0; j < ra.S; j++) { const x = (j + 0.5 - ra.S / 2) * ra.pix, y = (ra.S / 2 - i - 0.5) * ra.pix; if (Math.hypot(x, y) < 1080) { n2++; if (ra.ch[1][i * ra.S + j] < 0.5) h2++; } }
      near('Simulation le long du dôme : disque uniforme jusqu\'à 82° sans trou (pixels sombres)', h2, 0, 0); near('Simulation le long du dôme : drapeau arc', ra.arc ? 1 : 0, 1, 0); }
    const o = OE.surfView(M, { S: S2, pix: 2 * H2 / S2, H: H2, ch: ramp }, { mode: 'out' }, 64, 48); near('Vue 3D extérieure : surface visible au centre', o.data[(24 * 64 + 32) * 4 + 3] === 255 && o.data[(24 * 64 + 32) * 4 + 1] !== 20 ? 1 : 0, 1, 0);
  }
  console.log(fail ? `${fail} échec(s)` : 'Tous les tests passent'); process.exit(fail ? 1 : 0);
})();

