var 
// src/catalogue/types.ts
m = class extends Error {
	problem;
	constructor(e) {
		super(e.code), this.problem = e, this.name = "CatalogueError";
	}
}, 
// src/catalogue/copy.ts
h = 33554432, g = /\.lrcat$/i, b = [
	".lock",
	"-lock",
	"-journal",
	"-wal",
	"-shm"
];
async function i(e) {
	let t = [];
	for await (let n of e.keys()) t.push(n);
	return t;
}
async function a(e) {
	return (await i(e)).filter((e) => g.test(e)).sort((e, t) => e.localeCompare(t));
}
async function o(e, t) {
	let n = new Set(b.map((e) => (t + e).toLowerCase()));
	if ((await i(e)).some((e) => n.has(e.toLowerCase()))) throw new m({ code: "in-use" });
}
async function s(e, t, n, { signal: r, onProgress: i, rangeBytes: a = h } = {}) {
	await o(e, t);
	let s = await e.getFileHandle(t), c = [], l = null, u = 0;
	do {
		r?.throwIfAborted();
		let e = await n(s, u, l ? Math.min(l.size, u + a) : a);
		if (l ??= e, e.size !== l.size || e.lastModified !== l.lastModified || e.data.length === 0 && u < l.size) throw new m({ code: "changed" });
		c.push(new Blob([e.data])), u += e.data.length, i?.(l.size === 0 ? 1 : u / l.size);
	} while (u < l.size);
	return await o(e, t), new Blob(c);
}
// src/develop/answers.ts
async function c(e) {
	let t = /* @__PURE__ */ new Map(), n = [];
	for await (let [{ id: r }, { edit: i, features: a, unreadable: o, unknown: s }] of e) {
		n.push({
			id: r,
			edited: i !== null,
			features: a,
			unreadable: o
		});
		for (let e of s) t.set(e, (t.get(e) ?? 0) + 1);
	}
	return {
		surveys: n,
		unknown: [...t]
	};
}
async function l(e) {
	let t = [];
	for await (let [{ id: n }, { edit: r }] of e) r && t.push([n, r]);
	return t;
}
// node_modules/safelight-lightroom-importer/src/utils/numeric.ts
function u(e, t, n) {
	return Math.max(t, Math.min(n, e));
}
// node_modules/safelight-lightroom-importer/src/captureone/mapping.ts
var d = {
	layers: "Layers",
	whiteBalance: "White balance",
	baseCharacteristics: "Base curve and camera profile",
	curve: "Curves that couldn't be read",
	lumaCurve: "Luma curve",
	levels: "Levels",
	contrast: "Contrast",
	brightness: "Brightness",
	saturation: "Saturation",
	highlights: "Highlights",
	shadows: "Shadows",
	whites: "Whites",
	blacks: "Blacks",
	clarity: "Clarity",
	structure: "Structure",
	dehaze: "Dehaze",
	colourBalance: "Colour balance",
	colourEditor: "Colour editor",
	blackAndWhiteMix: "Black and white mix",
	splitTones: "Split tones",
	vignette: "Vignette",
	grain: "Film grain",
	sharpening: "Sharpening",
	noiseReduction: "Noise reduction",
	moire: "Moiré and purple fringing",
	lens: "Lens corrections",
	perspective: "Perspective corrections",
	crop: "Crop",
	rotation: "Rotation"
}, f = (e) => e.split(/[;|,]/).map(Number), p = (e) => (t) => f(t).some((t) => t !== e), e = (e) => (t) => f(t)[0] !== e, t = (e) => e !== "", n = (e) => e.split(";").some((e) => e.split(",").slice(3, 6).some((e) => Number(e) !== 0)), _ = /^\s*(-?[\d.]+(?:e-?\d+)?)\s*,\s*(-?[\d.]+(?:e-?\d+)?)\s*$/i;
function v(e) {
	let t = e.split(";").map((e) => {
		let [, t, n] = _.exec(e) ?? [];
		return {
			x: Number(t),
			y: Number(n)
		};
	});
	return t.length >= 2 && t.every(({ x: e, y: n }, r) => Number.isFinite(e) && Number.isFinite(n) && (r === 0 || e > t[r - 1].x)) ? t.map(({ x: e, y: t }) => ({
		x: u(e, 0, 1),
		y: u(t, 0, 1)
	})) : null;
}
var y = (e) => {
	if (e === "") return !1;
	let t = v(e);
	return t === null || !(t[0].x === 0 && t[t.length - 1].x === 1 && t.every(({ x: e, y: t }) => e === t));
}, r = (e, ...t) => ({
	keys: t,
	control: e,
	inUse: p(0),
	slider: !0
}), x = (e, t, ...n) => ({
	keys: n,
	control: e,
	inUse: t
}), S = [
	x("whiteBalance", t, "WhiteBalance", "WhiteBalanceTemperature", "WhiteBalanceTint"),
	x("baseCharacteristics", t, "FilmCurve", "ICCProfile"),
	x("lumaCurve", y, "GradationCurveY"),
	x("levels", p(1), "Highlight", "TargetHighlight"),
	x("levels", p(0), "Shadow", "TargetShadow", "Midtone"),
	r("contrast", "Contrast"),
	r("brightness", "Brightness"),
	r("highlights", "HighlightRecovery", "HighlightRecoveryEx"),
	r("shadows", "ShadowRecovery"),
	r("whites", "WhiteRecovery"),
	r("blacks", "BlackRecovery"),
	r("clarity", "Clarity"),
	r("structure", "ClarityStructure"),
	r("dehaze", "DehazeAmount"),
	x("colourBalance", p(1), "ColorBalance", "ColorBalanceShadow", "ColorBalanceMidtone", "ColorBalanceHighlight"),
	x("colourEditor", n, "ColorCorrections"),
	x("splitTones", p(0), "BwLightSaturation", "BwDarkSaturation"),
	x("vignette", e(0), "Vignetting"),
	r("grain", "FilmGrainAmount"),
	x("sharpening", p(0), "UsmAmount"),
	x("noiseReduction", p(0), "NrAmount", "CnrAmount", "BrAmount", "CleanLongExposureAmount"),
	x("moire", e(0), "Moire", "PurpleFringing"),
	x("lens", p(0), "ChromaticAberEnabled", "LensShift", "LensTilt", "LensLCCDustRemovalEnabled", "LensLccLightFalloffAmount"),
	x("crop", p(0), "Crop"),
	x("rotation", p(0), "Rotation")
], ee = new Map(S.flatMap((e) => e.keys.map((t) => [t.toLowerCase(), e]))), C = [
	["gradationcurve", "rgb"],
	["gradationcurvered", "red"],
	["gradationcurvegreen", "green"],
	["gradationcurveblue", "blue"]
], te = [
	"bwred",
	"bwyellow",
	"bwgreen",
	"bwcyan",
	"bwblue",
	"bwmagenta"
], w = /* @__PURE__ */ new Set([
	"name",
	"uuid",
	"stylesource",
	"exposure",
	"saturation",
	"bwenabled",
	"bwlighthue",
	"bwdarkhue",
	"claritymethod",
	"dehazecolor",
	"enabled",
	"filmgraintype",
	"filmgraingranularity",
	"filmgraindensity",
	"noisedetailsamount",
	"targetenable",
	"usmmethod",
	"usmradius",
	"usmthreshold",
	"lensaperture",
	"lenschromafringing",
	"lensfocallength",
	"lensgeoabr",
	"lensid",
	"lenslightfalloff",
	"lensopticcenter",
	"lensopticcenterenabled",
	"lensradialblur",
	"lensshiftdirection",
	"lensshiftxy",
	"lenstiltdirection",
	...C.map(([e]) => e),
	...te
]), T = /^(keystone|perspective)/, E = /^[A-Z][A-Za-z0-9_]{1,40}$/, D = /^(0(\.0*)?|)$/, O = (e) => Math.round(e * 10) / 10, k = () => [{
	x: 0,
	y: 0
}, {
	x: 1,
	y: 1
}], 
// node_modules/safelight-lightroom-importer/src/captureone/style-parser.ts
ne = /^\uFEFF?\s*<\?xml[^>]*\?>/, 
// src/develop/changes.ts
A = {
	exposure: 0,
	contrast: 0,
	highlights: 0,
	shadows: 0,
	whites: 0,
	blacks: 0,
	texture: 0,
	clarity: 0,
	dehaze: 0,
	vibrance: 0,
	saturation: 0,
	sharpening: 25,
	sharpenRadius: 1,
	sharpenDetail: 25,
	sharpenMasking: 0,
	luminanceNR: 0,
	luminanceNRDetail: 50,
	luminanceNRContrast: 0,
	colorNR: 25,
	colorNRDetail: 50,
	colorNRSmoothness: 50,
	straighten: 0
}, j = [
	...Object.keys(A),
	"crop",
	"hsl",
	"toneCurve",
	"colorGrading",
	"vignette",
	"grain",
	"temperature",
	"tint"
], re = (e) => e in A, M = {
	raw: {
		sharpening: 40,
		colorNR: 25
	},
	rendered: {
		sharpening: 0,
		colorNR: 0
	}
}, ie = (e) => Object.values(e).every((e) => e === 0), ae = (e) => Object.values(e).every((e) => e.every((e) => e.x === e.y)), oe = ({ sat: e, luma: t }) => e === 0 && t === 0;
function se(e, t) {
	let n = Object.keys(e).filter((n) => function(e, t, n) {
		if (re(e)) {
			let r = n ? M.raw : M.rendered;
			return t[e] !== (r[e] ?? A[e]);
		}
		let { hsl: r, toneCurve: i, colorGrading: a, vignette: o, grain: s } = t;
		switch (e) {
			case "hsl": return !!r && !Object.values(r).every(ie);
			case "toneCurve": return !!i && !ae(i);
			case "colorGrading": return !!a && ![
				a.shadows,
				a.midtones,
				a.highlights,
				a.global
			].every(oe);
			case "vignette": return !!o && o.amount !== 0;
			case "grain": return !!s && s.amount !== 0;
			default: return !0;
		}
	}(n, e, t));
	return n.length === 0 ? null : Object.fromEntries(n.map((t) => [t, e[t]]));
}
// src/develop/features.ts
var ce = [
	"masks",
	"spots",
	"perspective",
	"crop",
	"lens",
	"parametricCurve",
	"calibration",
	"blackAndWhiteMix",
	"profile",
	"pointColour",
	"lensBlur",
	"hdr",
	"relativeWhiteBalance",
	"olderProcess",
	"autoTone"
], le = [
	"blending",
	"orientation",
	"olderCrop",
	"toneMapping",
	"toneRegions",
	"curvesAndLevels",
	"blackLevel",
	"automaticExposure",
	"channelMixer",
	"colourTools",
	"localContrast",
	"effects",
	"otherTools"
], ue = [.../* @__PURE__ */ new Set([
	...ce,
	...le,
	...Object.keys(d)
])], de = (e) => ue.filter((t) => e.has(t)), et = [
	"PerspectiveVertical",
	"PerspectiveHorizontal",
	"PerspectiveRotate",
	"PerspectiveAspect",
	"PerspectiveX",
	"PerspectiveY",
	"PerspectiveUpright"
], tt = [
	"LensProfileEnable",
	"LensManualDistortionAmount",
	"VignetteAmount",
	"DefringePurpleAmount",
	"DefringeGreenAmount"
], nt = [
	"ParametricShadows",
	"ParametricDarks",
	"ParametricLights",
	"ParametricHighlights"
], rt = [
	"ShadowTint",
	"RedHue",
	"RedSaturation",
	"GreenHue",
	"GreenSaturation",
	"BlueHue",
	"BlueSaturation"
], it = [
	"Red",
	"Orange",
	"Yellow",
	"Green",
	"Aqua",
	"Blue",
	"Purple",
	"Magenta"
].map((e) => `GrayMixer${e}`), at = ["IncrementalTemperature", "IncrementalTint"], ot = [
	...et,
	...tt,
	...nt,
	...rt,
	...it,
	...at,
	"PerspectiveScale",
	"ConvertToGrayscale",
	"CameraProfile",
	"HDREditMode",
	"ProcessVersion"
], st = [
	"Red",
	"Orange",
	"Yellow",
	"Green",
	"Aqua",
	"Blue",
	"Purple",
	"Magenta"
], ct = [
	"Exposure2012",
	"Exposure",
	"Contrast2012",
	"Highlights2012",
	"Shadows2012",
	"Whites2012",
	"Blacks2012",
	"Texture",
	"Clarity2012",
	"Clarity",
	"Dehaze",
	"Vibrance",
	"Saturation",
	"WhiteBalance",
	"Temperature",
	"Tint",
	"Sharpness",
	"SharpenRadius",
	"SharpenDetail",
	"SharpenEdgeMasking",
	"LuminanceSmoothing",
	"LuminanceNoiseReductionDetail",
	"LuminanceNoiseReductionContrast",
	"ColorNoiseReduction",
	"ColorNoiseReductionDetail",
	"ColorNoiseReductionSmoothness",
	...[
		"Hue",
		"Saturation",
		"Luminance"
	].flatMap((e) => st.map((t) => `${e}Adjustment${t}`)),
	"ToneCurvePV2012",
	"ToneCurvePV2012Red",
	"ToneCurvePV2012Green",
	"ToneCurvePV2012Blue",
	...[
		"Shadow",
		"Midtone",
		"Highlight",
		"Global"
	].flatMap((e) => [
		"Hue",
		"Sat",
		"Lum"
	].map((t) => `ColorGrade${e}${t}`)),
	"SplitToningShadowHue",
	"SplitToningShadowSaturation",
	"SplitToningHighlightHue",
	"SplitToningHighlightSaturation",
	"PostCropVignetteAmount",
	"PostCropVignetteMidpoint",
	"PostCropVignetteRoundness",
	"PostCropVignetteFeather",
	"PostCropVignetteHighlightContrast",
	"GrainAmount",
	"GrainSize",
	"GrainFrequency",
	"CropLeft",
	"CropTop",
	"CropRight",
	"CropBottom",
	"CropAngle"
], lt = /* @__PURE__ */ "AllowFastRender.AlreadyApplied.AsShotTemperature.AsShotTint.AutoBrightness.AutoContrast.AutoExposure.AutoGrayscaleMix.AutoLateralCA.AutoShadows.AutoTone.AutoToneDigest.AutoToneDigestNoSat.AutoWhiteVersion.Brightness.CameraProfileDigest.ChromaticAberrationB.ChromaticAberrationR.ColorGradeBlending.Contrast.CropConstrainAspectRatio.CropConstrainToWarp.CropUnitsPerInch.CustomTemperature.CustomTint.Defringe.DefringeGreenHueHi.DefringeGreenHueLo.DefringePurpleHueHi.DefringePurpleHueLo.EnableCalibration.EnableCircularGradientBasedCorrections.EnableColorAdjustments.EnableDetail.EnableEffects.EnableGradientBasedCorrections.EnableGrayscaleMix.EnableLensCorrections.EnableMaskGroupBasedCorrections.EnablePaintBasedCorrections.EnableRedEye.EnableRetouch.EnableSplitToning.EnableToneCurve.EnableTransform.FillLight.GrainSeed.HasCrop.HasSettings.HighlightRecovery.HueAdjustment.InternalAutoLateralCA.LensManualDistortionAmount.LensProfileChromaticAberrationScale.LensProfileDigest.LensProfileDistortionScale.LensProfileFilename.LensProfileIsEmbedded.LensProfileName.LensProfileSetup.LensProfileVignettingScale.OverrideLookVignette.ParametricHighlightSplit.ParametricMidtoneSplit.ParametricShadowSplit.PostCropVignetteStyle.RawFileName.Shadows.SplitToningBalance.ToneCurve.ToneCurveBlue.ToneCurveGreen.ToneCurveName.ToneCurveName2012.ToneCurveRed.ToneMapStrength.UprightCenterMode.UprightCenterNormX.UprightCenterNormY.UprightFocalLength35mm.UprightFocalMode.UprightFourSegmentsCount.UprightPreview.UprightTransformCount.UprightVersion.Version.VignetteMidpoint".split(".");
[
	...ot,
	...ct,
	...lt
];
// src/sidecars/capture-one-cos.ts
var ut = {
	1: "red",
	3: "yellow",
	4: "green",
	5: "blue",
	7: "purple"
}, dt = /^(Basic|Contact|Content|Image|Status|Getty|Color_tag)_|^Rating$/, en = (e, t) => {
	let n = ((e, t) => [...e.children].find((e) => e.tagName === t))(e, t);
	return n ? function(e) {
		let t = /* @__PURE__ */ new Map();
		for (let n of e.querySelectorAll("E")) {
			let e = n.getAttribute("K"), r = n.getAttribute("V");
			e && r !== null && !n.closest("LD") && t.set(e, r);
		}
		return t;
	}(n) : /* @__PURE__ */ new Map();
}, tn = (e) => [...new Set(e.split(",").flatMap((e) => e.replace(/\|\|\d*\s*$/, "").trim() || []))];
// src/develop/crop.ts
function nn(e, t, n) {
	switch (n) {
		case 90: return [1 - t, e];
		case 180: return [1 - e, 1 - t];
		case 270: return [t, 1 - e];
		default: return [e, t];
	}
}
// src/sidecars/blob.ts
var rn = /^(?:[0-9a-f]{2})*$/, an = /^gz\d\d([A-Za-z0-9+/]+=*)$/;
async function on(e) {
	let { readable: t, writable: n } = new DecompressionStream("deflate"), r = n.getWriter(), i = Promise.all([r.write(e), r.close()]), [a] = await Promise.all([new Response(t).arrayBuffer(), i]);
	return a;
}
async function sn(e) {
	if (rn.test(e)) return new DataView(Uint8Array.from(e.match(/../g) ?? [], (e) => Number.parseInt(e, 16)).buffer);
	let [, t] = an.exec(e) ?? [];
	if (!t) return null;
	try {
		return new DataView(await on(Uint8Array.from(atob(t), (e) => e.charCodeAt(0))));
	} catch {
		return null;
	}
}
// src/sidecars/darktable-history.ts
var cn = new Map(Object.entries({
	toneMapping: [
		"basecurve",
		"filmic",
		"filmicrgb",
		"sigmoid",
		"agx",
		"spektrafilm"
	],
	toneRegions: [
		"toneequal",
		"shadhi",
		"relight",
		"globaltonemap",
		"tonemap",
		"zonesystem",
		"lowlight"
	],
	curvesAndLevels: [
		"tonecurve",
		"rgbcurve",
		"rgblevels",
		"levels",
		"satcurvergb",
		"colisa",
		"basicadj"
	],
	colourBalance: [
		"colorbalance",
		"colorbalancergb",
		"colorcorrection",
		"colorcontrast",
		"velvia",
		"vibrance",
		"splittoning",
		"colorharmonizer"
	],
	colourTools: [
		"colorzones",
		"colorequal",
		"lut3d",
		"colorchecker",
		"colormapping",
		"colortransfer",
		"primaries",
		"neutral",
		"colorreconstruct"
	],
	channelMixer: ["channelmixer", "monochrome"],
	localContrast: [
		"bilat",
		"atrous",
		"clahe",
		"contrastntexture",
		"diffuse",
		"equalizer",
		"highpass",
		"lowpass",
		"sharpen"
	],
	noiseReduction: [
		"denoiseprofile",
		"nlmeans",
		"bilateral",
		"rawdenoise",
		"cacorrectrgb",
		"defringe"
	],
	dehaze: ["hazeremoval"],
	lens: ["lens"],
	spots: ["spots", "retouch"],
	olderCrop: ["clipping"],
	vignette: ["vignette"],
	grain: ["grain"],
	effects: [
		"bloom",
		"blurs",
		"borders",
		"censorize",
		"colorize",
		"enlargecanvas",
		"graduatednd",
		"invert",
		"liquify",
		"negadoctor",
		"overlay",
		"soften",
		"watermark"
	]
}).flatMap(([e, t]) => t.map((t) => [t, e]))), ln = /* @__PURE__ */ new Set([
	"rawprepare",
	"demosaic",
	"demosaicscale",
	"colorin",
	"colorout",
	"gamma",
	"highlights",
	"hotpixels",
	"cacorrect",
	"rotatepixels",
	"scalepixels",
	"finalscale",
	"dither",
	"overexposed",
	"rawoverexposed",
	"mask_manager",
	"profile_gamma",
	"rasterfile"
]), un = /* @__PURE__ */ new Set([
	"exposure",
	"crop",
	"ashift",
	"flip",
	"temperature",
	"channelmixerrgb"
]), dn = /^[a-z0-9_]{1,40}$/, N = class extends Error {}, er = class {
	view;
	constructor(e) {
		this.view = e;
	}
	float(e) {
		if (e + 4 > this.view.byteLength) throw new N();
		return this.view.getFloat32(e, !0);
	}
	int(e) {
		if (e + 4 > this.view.byteLength) throw new N();
		return this.view.getInt32(e, !0);
	}
};
async function P(e) {
	let t = await sn(e);
	if (!t) throw new N();
	return new er(t);
}
var F = async ({ blend: e }) => !!e && (await P(e)).int(0) !== 0, tr = -.000244140625, nr = [.7, .5], rr = .7;
async function ir({ version: e, params: t }) {
	let n = await P(t);
	if (e === 2) return {
		black: n.float(0),
		stops: n.float(4),
		automatic: !1
	};
	if (e === 3) return {
		black: n.float(0),
		stops: n.float(4),
		automatic: n.int(8) !== 0
	};
	if (e >= 4 && e <= 7) return {
		automatic: n.int(0) !== 0,
		black: n.float(4),
		stops: n.float(8)
	};
	throw new N();
}
var I = (e) => Math.round(e * 100) / 100;
function ar(e) {
	return e.black === tr ? nr.find((t) => t === I(e.stops)) ?? rr : 0;
}
var L = [
	0,
	0,
	1,
	1
], or = (e) => e.every((e, t) => e === L[t]), sr = ([e, t, n, r]) => [
	e,
	t,
	n,
	r
].every(Number.isFinite) && e < n && t < r;
function cr([e, t, n, r], i) {
	let [a, o] = nn(e, t, i), [s, c] = nn(n, r, i);
	return [
		Math.min(a, s),
		Math.min(o, c),
		Math.max(a, s),
		Math.max(o, c)
	];
}
async function lr({ version: e, params: t }) {
	if (e < 1 || e > 3) throw new N();
	let n = await P(t), r = [
		n.float(0),
		n.float(4),
		n.float(8),
		n.float(12)
	];
	if (!sr(r)) throw new N();
	return r;
}
var ur = {
	1: {},
	2: {
		aspect: 24,
		model: 28
	},
	3: {
		aspect: 24,
		model: 28,
		box: 40
	},
	4: {
		shear: 12,
		aspect: 28,
		model: 32,
		box: 44
	},
	5: {
		shear: 12,
		aspect: 28,
		model: 32,
		box: 40
	}
};
async function dr({ version: e, params: t }) {
	let n = ur[e];
	if (!n) throw new N();
	let r = await P(t), { shear: i, aspect: a, model: o, box: s } = n, c = a !== void 0 && o !== void 0 && r.int(o) !== 0 && r.float(a) !== 1, l = s === void 0 ? L : [
		r.float(s),
		r.float(s + 8),
		r.float(s + 4),
		r.float(s + 12)
	];
	return {
		degrees: r.float(0),
		warps: r.float(4) !== 0 || r.float(8) !== 0 || i !== void 0 && r.float(i) !== 0 || c,
		box: l.some(Number.isNaN) ? L : l
	};
}
var ei = {
	1: 0,
	6: 90,
	3: 180,
	8: 270
}, ti = {
	0: 0,
	5: 90,
	3: 180,
	6: 270
}, ni = -1;
async function ri({ version: e, params: t }) {
	let n = (await P(t)).int(0);
	return e === 1 ? n === 0 ? null : NaN : n === ni ? null : ti[n] ?? NaN;
}
var ii = 45, ai = ([e, t, n, r], [i, a, o, s]) => {
	let c = n - e, l = r - t;
	return [
		e + i * c,
		t + a * l,
		e + o * c,
		t + s * l
	];
}, oi = (e, t) => t === 0 || t === 3 || e === 4 && t === 4;
async function si(e, { version: t, params: n }) {
	return t < 4 ? e.length > 1 : !oi(t, (await P(n)).int(16));
}
async function ci({ params: e }) {
	let t = await P(e), [n, r, i] = [
		0,
		16,
		32
	];
	return Array.from({ length: 6 }, (e, t) => t * 16).flatMap((e) => [
		e,
		e + 4,
		e + 8
	]).some((e) => t.float(e) !== +(e === n || e === r + 4 || e === i + 8)) || t.int(120) !== 10;
}
async function li(e, t) {
	let n = /* @__PURE__ */ new Set(), r = /* @__PURE__ */ new Set(), i = /* @__PURE__ */ new Map();
	for (let t of [...e].sort((e, t) => e.number - t.number)) {
		let e = i.get(t.operation) ?? /* @__PURE__ */ new Map();
		i.set(t.operation, e), e.set(t.instance, [...e.get(t.instance) ?? [], t]);
	}
	let a = (e) => [...i.get(e)?.values() ?? []].filter((e) => e[e.length - 1].enabled), o = (e) => e[e.length - 1];
	async function s() {
		let e = {}, r = a("crop"), s = a("ashift"), c = a("flip"), l = t.exifOrientation === void 0 ? t.rotation : ei[t.exifOrientation] ?? NaN, u = i.has("flip") && c.length === 0 ? 0 : c.length === 1 ? await ri(o(c[0])) : null, d = u ?? l;
		(c.length > 1 || u !== null && u !== l) && n.add("orientation");
		let f = Number.isNaN(d) || c.length > 1, p = s.length === 1 ? await dr(o(s[0])) : null, m = s.length > 1 || !!p?.warps;
		m && n.add("perspective");
		let h = m ? 0 : p?.degrees ?? 0, g = !f && Math.abs(h) <= ii;
		h !== 0 && (g ? e.straighten = I(h) : n.add("perspective"));
		let _ = r.length === 1 ? await lr(o(r[0])) : L, v = r.length > 1 || !or(_), y = p?.box ?? L;
		return !v && (h === 0 || or(y)) || (r.length > 1 || r.length === 1 && await F(o(r[0])) || m || !g || h !== 0 && !(t.aspect > 0) ? n.add("crop") : e.crop = function(e, t, n) {
			let r = t * Math.PI / 180, i = Math.abs(Math.cos(r)), a = Math.abs(Math.sin(r)), o = i + a / n, s = i + a * n, [c, l, u, d] = e;
			return {
				x: (c - .5) * o + .5,
				y: (l - .5) * s + .5,
				width: (u - c) * o,
				height: (d - l) * s
			};
		}(ai(cr(h === 0 ? L : y, t.rotation), cr(_, (t.rotation - d + 360) % 360)), h, t.aspect || 1)), e;
	}
	let c = {};
	try {
		for (let [e, t] of i) {
			if (a(e).length === 0) continue;
			for (let e of t.values()) o(e).enabled && await F(o(e)) && n.add("blending");
			let i = cn.get(e);
			i ? n.add(i) : !un.has(e) && !ln.has(e) && (n.add("otherTools"), dn.test(e) && r.add(e));
		}
		let e = 0;
		for (let t of a("exposure")) {
			let r = await ir(o(t)), i = t[0].instance === 0 ? await ir(t[0]) : null;
			await F(o(t)) || (r.automatic ? n.add("automaticExposure") : (r.black !== 0 && r.black !== tr && n.add("blackLevel"), e += r.stops - (i ? ar(i) : 0)));
		}
		I(e) !== 0 && (c.exposure = Math.min(5, Math.max(-5, I(e))));
		for (let e of a("temperature")) await si(e, o(e)) && n.add("whiteBalance");
		for (let e of a("channelmixerrgb")) await ci(o(e)) && n.add("channelMixer");
		Object.assign(c, await s());
	} catch (e) {
		if (e instanceof N) return {
			edit: null,
			features: [],
			unknown: [],
			unreadable: !0
		};
		throw e;
	}
	return {
		edit: se(c, t.raw),
		features: de(n),
		unknown: [...r],
		unreadable: !1
	};
}
// src/sidecars/darktable-xmp.ts
var R = "http://www.w3.org/1999/02/22-rdf-syntax-ns#", z = "http://darktable.sf.net/", ui = "http://ns.adobe.com/xap/1.0/", di = "http://purl.org/dc/elements/1.1/", ea = "http://ns.adobe.com/lightroom/1.0/", ta = [
	"red",
	"yellow",
	"green",
	"blue",
	"purple"
], na = -1, B = (e, t, n) => e.getAttributeNS(t, n) ?? [...e.children].find((e) => e.namespaceURI === t && e.localName === n)?.textContent?.trim() ?? null;
function V(e, t, n) {
	let r = Number(B(e, z, t) ?? NaN);
	return Number.isInteger(r) ? r : n;
}
var ra = (e, t, n) => [...e.getElementsByTagNameNS(t, n)[0]?.getElementsByTagNameNS(R, "li") ?? []], H = (e, t, n) => ra(e, t, n).flatMap((e) => e.textContent?.trim() || []);
function ia(e, t) {
	let n = [...e.children].find((e) => e.namespaceURI === R && e.localName === "Description") ?? e, r = B(n, z, "operation"), i = B(n, z, "params"), a = V(n, "modversion", -1);
	return !r || i === null || a < 0 ? null : {
		number: V(n, "num", t),
		operation: r,
		version: a,
		params: i,
		enabled: V(n, "enabled", 0) === 1,
		instance: V(n, "multi_priority", 0),
		blend: B(n, z, "blendop_params"),
		blendVersion: V(n, "blendop_version", 1)
	};
}
var aa = (e) => e.slice(e.lastIndexOf("|") + 1), 
// src/sidecars/find.ts
oa = /^settings(\d*)$/i;
async function U(e) {
	let t = [];
	for await (let n of e.keys()) t.push(n);
	return t;
}
var sa = /^(.*)_\d{2,4}(\.[^.]+)\.xmp$/i, ca = {
	darktable: async function(e, t) {
		let n = await U(e), r = new Map(n.map((e) => [e.toLowerCase(), e])), i = [], a = /* @__PURE__ */ new Set();
		for (let n of t) {
			let t = r.get(`${n.filename}.xmp`.toLowerCase());
			t && (a.add(t), i.push({
				photo: n,
				file: await e.getFileHandle(t),
				version: ""
			}));
		}
		let o = new Set(t.map(({ filename: e }) => e.toLowerCase()));
		return {
			sidecars: i,
			duplicates: n.filter((e) => {
				let [, t, n] = sa.exec(e) ?? [];
				return t !== void 0 && !a.has(e) && o.has(`${t}${n}`.toLowerCase());
			}).length
		};
	},
	captureOne: async function(e, t) {
		let n = (await U(e)).find((e) => e.toLowerCase() === "captureone");
		if (!n) return {
			sidecars: [],
			duplicates: 0
		};
		let r = await e.getDirectoryHandle(n), i = (await U(r)).flatMap((e) => {
			let t = oa.exec(e)?.[1];
			return t === void 0 ? [] : [{
				name: e,
				version: t
			}];
		}).sort((e, t) => Number(t.version) - Number(e.version)), a = new Map(t.map((e) => [`${e.filename}.cos`.toLowerCase(), e])), o = [];
		for (let { name: e, version: t } of i) {
			if (a.size === 0) break;
			let n = await r.getDirectoryHandle(e);
			for (let e of await U(n)) {
				let r = a.get(e.toLowerCase());
				r && (a.delete(e.toLowerCase()), o.push({
					photo: r,
					file: await n.getFileHandle(e),
					version: t
				}));
			}
		}
		return {
			sidecars: o,
			duplicates: 0
		};
	}
};
async function la(e, t, n) {
	let r = /* @__PURE__ */ new Map();
	for (let e of t) e.copyOf === void 0 && e.directoryHandle && r.set(e.folder, [...r.get(e.folder) ?? [], e]);
	let i = {
		sidecars: [],
		duplicates: 0
	};
	for (let t of r.values()) {
		n.throwIfAborted();
		let { directoryHandle: r } = t[0];
		if (!r) continue;
		let { sidecars: a, duplicates: o } = await ca[e](r, t);
		i.sidecars.push(...a), i.duplicates += o;
	}
	return i;
}
// src/sidecars/source.ts
var ua = 8, da = 1, eo = async (e) => (await e.getFile()).text();
async function to(e, { file: t, version: n }) {
	let r;
	try {
		r = await eo(t);
	} catch {
		return "unreadable";
	}
	if (e === "captureOne") {
		let e = function(e) {
			let t = function(e) {
				let t = new DOMParser().parseFromString(`<file>${e.replace(ne, "").replace(/^\uFEFF/, "")}</file>`, "application/xml");
				return t.querySelector("parsererror") ? null : t.documentElement;
			}(e)?.querySelector(":scope > IMG"), n = t ? [...t.children].filter(({ tagName: e }) => e === "VAR") : [];
			if (n.length === 0) return null;
			let [r] = n, i = en(r, "AL"), a = new Map([...i].filter(([e]) => dt.test(e)));
			for (let [e, t] of en(r, "MD")) a.set(e, t);
			let o = Number(a.get("Basic_Rating") ?? a.get("Rating") ?? 0), s = Number(a.get("Color_tag_index") ?? 0);
			return {
				rating: Number.isInteger(o) && o >= 1 && o <= 5 ? o : 0,
				flag: "none",
				label: ut[s] ?? "none",
				otherLabel: s !== 0 && !(s in ut),
				moreLabels: 0,
				keywords: tn(a.get("Content_Keywords") ?? ""),
				variants: n.length - 1,
				develop: async ({ raw: e }) => {
					let { params: t, leftOut: n, unknown: a } = function(e) {
						let t = new Map([...e].map(([e, t]) => [e.toLowerCase(), t])), n = {}, r = /* @__PURE__ */ new Map(), i = [], a = (e, t) => {
							r.has(e) || r.set(e, t === void 0 || !Number.isFinite(t) ? { control: e } : {
								control: e,
								amount: O(t)
							});
						}, o = (e) => {
							let n = Number.parseFloat(t.get(e) ?? "0");
							return Number.isFinite(n) ? n : 0;
						}, s = Math.round(o("exposure") * 100) / 100;
						s !== 0 && (n.exposure = u(s, -5, 5));
						let c = o("saturation"), l = o("bwenabled") !== 0;
						l || c <= -100 ? n.saturation = -100 : c !== 0 && a("saturation", c), l && te.some((e) => o(e) !== 0) && a("blackAndWhiteMix");
						let f = {
							rgb: k(),
							red: k(),
							green: k(),
							blue: k()
						};
						for (let [e, r] of C) {
							let i = t.get(e);
							if (i === void 0 || !y(i)) continue;
							let o = v(i);
							o ? (f[r] = o, n.toneCurve = f) : a("curve");
						}
						for (let [t, n] of e) {
							let e = t.toLowerCase(), r = ee.get(e);
							r ? r.inUse(n) && a(r.control, r.slider && Number(n)) : T.test(e) ? D.test(n) || a("perspective") : !w.has(e) && E.test(t) && !D.test(n) && i.push(t);
						}
						return {
							params: n,
							leftOut: Object.keys(d).flatMap((e) => r.get(e) ?? []),
							unknown: i
						};
					}(new Map([...i].filter(([e]) => !dt.test(e)))), o = new Set(n.map(({ control: e }) => e));
					return r.querySelector("LD") && o.add("layers"), {
						edit: se(t, e),
						features: de(o),
						unknown: a,
						unreadable: !1
					};
				}
			};
		}(r);
		return e ? {
			...e,
			version: n
		} : "unreadable";
	}
	return r.includes("darktable.sf.net") ? function(e) {
		let t = new DOMParser().parseFromString(e.replace(/^\uFEFF/, ""), "application/xml"), n = [...t.getElementsByTagNameNS(R, "Description")].find((e) => B(e, z, "xmp_version") !== null);
		if (!n || t.querySelector("parsererror")) return null;
		let r = Number(B(n, ui, "Rating") ?? 0), i = H(t, z, "colorlabels").flatMap((e) => ta[Number(e)] ?? []), a = H(t, ea, "hierarchicalSubject"), o = ra(t, z, "history").map(ia), s = o.filter((e) => e !== null), c = V(n, "history_end", o.length), l = t.getElementsByTagNameNS(z, "history_operation").length > 0;
		return {
			version: /^\d+$/.exec(B(n, z, "xmp_version") ?? "")?.[0] ?? "",
			rating: Number.isInteger(r) && r >= 1 && r <= 5 ? r : 0,
			flag: r === na ? "reject" : "none",
			label: i[0] ?? "none",
			otherLabel: !1,
			moreLabels: Math.max(0, i.length - 1),
			keywords: [...new Set(a.length > 0 ? a.map(aa) : H(t, di, "subject"))],
			variants: 0,
			develop: async (e) => l || s.length < o.length ? {
				edit: null,
				features: [],
				unknown: [],
				unreadable: !0
			} : function(e) {
				let t = (t) => B(e, z, `history_${t}_hash`), n = t("current");
				return !!n && (n === t("auto") || n === t("basic"));
			}(n) ? {
				edit: null,
				features: [],
				unknown: [],
				unreadable: !1
			} : li(s.filter((e) => e.number < c), e)
		};
	}(r) ?? "unreadable" : "foreign";
}
var no = (e, t) => Number(e) - Number(t);
async function ro(e, t, n, r, i) {
	let { sidecars: a, duplicates: o } = await la(e, n, r), s = /* @__PURE__ */ new Map(), c = [], l = {
		virtualCopies: o,
		otherLabels: 0,
		moreLabels: 0,
		unreadableSidecars: 0
	};
	for (let t = 0; t < a.length; t += ua) {
		r.throwIfAborted(), i(t / a.length);
		let n = a.slice(t, t + ua);
		(await Promise.all(n.map((t) => to(e, t)))).forEach((e, t) => {
			if (e === "foreign") return;
			if (e === "unreadable") {
				l.unreadableSidecars++;
				return;
			}
			let r = s.size + 1;
			s.set(r, e);
			let { rating: i, flag: a, label: o, keywords: u } = e;
			c.push({
				id: r,
				root: da,
				path: n[t].photo.relPath,
				rating: i,
				flag: a,
				label: o,
				orientation: "",
				keywords: u
			}), l.virtualCopies += e.variants, e.otherLabel && l.otherLabels++, e.moreLabels > 0 && l.moreLabels++;
		});
	}
	if (r.throwIfAborted(), c.length === 0 && l.unreadableSidecars === 0) throw new m({ code: e === "darktable" ? "no-darktable-sidecars" : "no-capture-one-settings" });
	return {
		byId: s,
		catalogue: {
			source: e,
			version: [...new Set([...s.values()].map(({ version: e }) => e))].filter((e) => e !== "").sort(no).join(", "),
			roots: [{
				id: da,
				path: t,
				photos: c.length
			}],
			photos: c,
			collections: [],
			leftOut: l
		}
	};
}
var W = {
	catalogue: [
		"develop",
		"ratings",
		"flags",
		"labels",
		"keywords",
		"collections"
	],
	darktable: [
		"develop",
		"ratings",
		"flags",
		"labels",
		"keywords"
	],
	captureOne: [
		"develop",
		"ratings",
		"labels",
		"keywords"
	]
}, io = {
	develop: !0,
	ratings: !0,
	flags: !0,
	labels: !0,
	keywords: !0,
	collections: !0
};
function ao(e, t, n) {
	return e === n || e === t ? "same" : t === n ? "fresh" : "taken";
}
var oo = ({ listed: e, photo: t }) => ({
	ratings: ao(e.rating, t.rating, 0),
	flags: ao(e.flag, t.flag, "none"),
	labels: ao(e.label, t.colorLabel, "none"),
	keywords: e.keywords.every((e) => t.keywords.includes(e)) ? "same" : "fresh"
});
function so(e, t, n) {
	let { listed: r, photo: i } = e, a = oo(e), o = (e) => t[e] && (a[e] === "fresh" || a[e] === "taken" && n === "replace"), s = {
		...o("ratings") && { rating: r.rating },
		...o("flags") && { flag: r.flag },
		...o("labels") && { colorLabel: r.label },
		...o("keywords") && { keywords: [.../* @__PURE__ */ new Set([...i.keywords, ...r.keywords])] }
	};
	return Object.keys(s).length > 0 ? s : null;
}
// src/import/apply.ts
var co = 200;
function lo(e, t) {
	return {
		...Object.fromEntries(j.flatMap((e) => e in t ? [[e, t[e]]] : [])),
		temperature: e.exif.colorTemperature ?? t.temperature
	};
}
async function uo(e, { pairs: t, collections: n, picked: r, own: i }, a, o) {
	let s = {
		metadata: 0,
		developed: 0,
		kept: 0,
		collections: 0,
		refused: [],
		stopped: !1
	}, c = r.develop ? Math.ceil(t.length / co) : 0, l = r.collections ? n : [], u = 1 + c + l.length, d = 0, f = () => o(++d / u), p = (t) => t.flatMap(({ listed: t, photo: n }) => {
		let r = e.photo(n.id);
		return r ? [{
			listed: t,
			photo: r
		}] : [];
	});
	await e.beforeBatch(t.map(({ photo: e }) => e.id));
	let m = /* @__PURE__ */ new Map();
	for (let e of p(t)) {
		let t = so(e, r, i);
		t && m.set(e.photo.id, t);
	}
	m.size > 0 && await e.setFields(m), s.metadata = m.size, f();
	for (let n = 0; n < c; n++) {
		if (a.aborted) return {
			...s,
			stopped: !0
		};
		let r = n * co, o = p(t.slice(r, r + co)), c = await e.edits(o), l = [];
		for (let { listed: t, photo: n } of o) {
			let r = c.get(t.id);
			r && (e.isEdited(n.id) ? i === "replace" ? l.push({
				photoId: n.id,
				params: {
					...lo(n, e.defaults()),
					...r
				}
			}) : s.kept++ : l.push({
				photoId: n.id,
				params: r
			}));
		}
		l.length > 0 && (s.developed += await e.applyEdits(l)), f();
	}
	for (let { name: t, photos: n } of l) {
		if (a.aborted) return {
			...s,
			stopped: !0
		};
		try {
			await e.addToCollection(t, n), s.collections++;
		} catch (e) {
			s.refused.push({
				name: t,
				reason: e instanceof Error ? e.message : String(e)
			});
		}
		f();
	}
	return s;
}
// src/import/match.ts
var G = (e) => e.replaceAll("\\", "/").replace(/\/+$/, "").normalize("NFC"), K = (e) => e.toLowerCase();
function es(e, t, n, r = /* @__PURE__ */ new Map()) {
	let i = `${G(t)}/`, a = function(e) {
		let t = /* @__PURE__ */ new Map();
		for (let n of e) {
			if (n.copyOf !== void 0) continue;
			let e = K(G(n.relPath)), r = t.get(e);
			r ? r.push(n) : t.set(e, [n]);
		}
		return (e) => {
			let n = t.get(K(e));
			return !n || n.length === 1 ? n?.[0] : n.find((t) => G(t.relPath) === e);
		};
	}(n), o = new Map(e.roots.map((e) => [e.id, {
		...e,
		path: r.get(e.id) ?? e.path,
		inFolder: 0,
		found: 0
	}])), s = [];
	for (let t of e.photos) {
		let e = o.get(t.root);
		if (!e) continue;
		let n = `${G(e.path)}/${G(t.path)}`;
		if (!K(n).startsWith(K(i))) continue;
		e.inFolder++;
		let r = a(n.slice(i.length));
		r && (e.found++, s.push({
			listed: t,
			photo: r
		}));
	}
	return {
		pairs: s,
		roots: [...o.values()]
	};
}
// src/import/report.ts
var ts = [
	["virtualCopies", "virtual copies"],
	["videos", "videos"],
	["incomplete", "photos without a file or folder record"],
	["smartCollections", "smart collections"],
	["otherCollections", "other collections"],
	["namedLabels", "colour labels named after no colour"],
	["unreadable", "ratings and flags with an unknown value"],
	["otherLabels", "colour labels without a counterpart"],
	["moreLabels", "photos with several colour labels"],
	["unreadableSidecars", "sidecars that couldn't be read"]
], ns = /^[A-D]{2}$/, rs = /^\d{1,10}(, \d{1,10})*$/, is = {
	catalogue: "Catalogue",
	darktable: "darktable sidecar",
	captureOne: "Capture One settings"
}, as = (e, t, n = "catalogue") => [`Catalogue Import ${e} report`, `${is[n]} version: ${t ? rs.test(t) ? t : "not a number" : "none"}`], q = (e, t) => {
	let n = [...t].map(([e, t]) => `  ${e}: ${t}`);
	return n.length > 0 ? [e, ...n] : [];
};
function os({ photos: e }) {
	let t = /* @__PURE__ */ new Map(), n = 0;
	for (let { orientation: r } of e) ns.test(r) ? t.set(r, (t.get(r) ?? 0) + 1) : n++;
	return [...[...t].sort(([, e], [, t]) => t - e).map(([e, t]) => `${e} ${t}`), ...n > 0 ? [`other ${n}`] : []].join(", ") || "none";
}
function ss({ catalogue: e, match: t, tally: n, unknown: r, extensionVersion: i }) {
	let { photos: a, roots: o, collections: s, leftOut: c } = e, l = (e) => a.filter(e).length, u = e.source === "catalogue";
	return `${[
		...as(i, e.version, e.source),
		"",
		u ? "In the catalogue" : "In the sidecars",
		`  photos: ${a.length}`,
		...u ? [`  root folders: ${o.length}`, `  collections: ${s.length}`] : [],
		`  with a rating: ${l((e) => e.rating > 0)}, a flag: ${l((e) => e.flag !== "none")}, a colour label: ${l((e) => e.label !== "none")}, keywords: ${l((e) => e.keywords.length > 0)}`,
		...u ? [`  orientations: ${os(e)}`] : [],
		...q("Left out", ts.flatMap(([e, t]) => c[e] ? [[t, c[e]]] : [])),
		"",
		...u ? [
			"In the open folder",
			`  photos listed there: ${t.roots.reduce((e, t) => e + t.inFolder, 0)}, found: ${t.pairs.length}`,
			`  root folders with photos there: ${t.roots.filter((e) => e.inFolder > 0).length}`
		] : [],
		...q("To bring across (new, already set in Safelight)", W[e.source].map((e) => [e, `${n.kinds[e].fresh}, ${n.kinds[e].taken}`])),
		...q("Can't be mapped (photos)", n.features),
		...n.unreadableSettings > 0 ? [`Settings that couldn't be read (photos): ${n.unreadableSettings}`] : [],
		...q("Settings not recognized (photos)", [...r].sort(([, e], [, t]) => t - e))
	].join("\n")}
`;
}
function cs({ code: e, version: t, missing: n }, r) {
	return `${[
		...as(r, t),
		`Not read: ${e}`,
		...n ? [`Missing: ${n.join(", ")}`] : []
	].join("\n")}
`;
}
// src/import/controller.ts
var ls = "com.safelight.collections", us = "collections", ds = "movedFolders", ec = 500, tc = 500, nc = (e) => e instanceof DOMException && e.name === "AbortError", rc = (e) => e instanceof Error ? e.message : String(e), 
// src/rt.ts
J, Y, 
// src/ui/words.ts
ic = {
	develop: "Develop settings",
	ratings: "Ratings",
	flags: "Flags",
	labels: "Colour labels",
	keywords: "Keywords",
	collections: "Collections"
}, ac = {
	keywords: "Added to the keywords a photo already has.",
	collections: "A collection inside a set is named after both, such as “Travel / Iceland”."
}, oc = {
	catalogue: "Tone, colour, curve, detail, vignette, grain and crop, as far as Safelight has the same control. The look is close, not identical.",
	darktable: "Exposure, crop and straighten: what does exactly the same in Safelight. The rest of the look has to be made anew.",
	captureOne: "Exposure, curves, and black and white: what is sure to mean the same in Safelight. The rest of the look has to be made anew."
}, sc = {
	...d,
	masks: "Masks",
	spots: "Spot removal",
	perspective: "Perspective corrections",
	crop: "Crops that can't be placed for sure",
	lens: "Lens corrections",
	parametricCurve: "Parametric curve",
	calibration: "Camera calibration",
	blackAndWhiteMix: "Black and white mix",
	profile: "Camera and creative profiles",
	pointColour: "Point colour",
	lensBlur: "Lens blur",
	hdr: "HDR editing",
	relativeWhiteBalance: "White balance set on a JPEG or other rendered file",
	olderProcess: "Tone sliders of an older process version",
	autoTone: "Auto tone values that were never worked out",
	blending: "Masks and blending",
	orientation: "Turns and mirrors",
	olderCrop: "Crop and rotation of an older version",
	toneMapping: "Tone mapping and base curve",
	toneRegions: "Tone equalizer, shadows and highlights",
	curvesAndLevels: "Curves and levels",
	blackLevel: "Black level",
	automaticExposure: "Automatic exposure",
	channelMixer: "Channel mixer and colour calibration",
	colourTools: "Colour zones, colour equalizer and look tables",
	localContrast: "Local contrast, sharpening and diffusion",
	effects: "Effects, frames and watermarks",
	otherTools: "Other tools"
}, cc = {
	virtualCopies: "Virtual copies",
	videos: "Videos",
	incomplete: "Photos without a file or folder record",
	smartCollections: "Smart collections",
	otherCollections: "Quick, print, book and other special collections",
	namedLabels: "Colour labels with a name of their own",
	unreadable: "Ratings and flags that couldn't be read",
	otherLabels: "Colour labels Safelight doesn't have",
	moreLabels: "Photos with several colour labels, of which the first comes across",
	unreadableSidecars: "Sidecars that couldn't be read"
}, lc = {
	"no-catalogue": "There is no catalogue (.lrcat) in that folder.",
	"in-use": "The catalogue is open in another program, or it wasn't closed properly. Close it there, opening it first if you need to, then try again.",
	changed: "The catalogue changed while it was being copied. Close the program that is using it, then try again.",
	"not-a-catalogue": "That file isn't a catalogue.",
	"unknown-version": "This catalogue's version ({version}) isn't one this import knows, so nothing was read from it.",
	"unknown-layout": "This catalogue isn't laid out as this import expects, so nothing was read from it.",
	"no-folder": "Open the folder your photos are in first. The sidecars beside them are read from there.",
	"no-darktable-sidecars": "None of the open folder's photos has a darktable sidecar (.xmp) beside it.",
	"no-capture-one-settings": "None of the open folder's photos has Capture One settings (.cos) in a CaptureOne folder beside it.",
	damaged: "The catalogue is damaged. Open it in the program it came from to repair it, then try again."
}, uc = {
	copying: "Copying the catalogue…",
	reading: "Reading the catalogue…",
	sidecars: "Reading the sidecars…",
	surveying: "Reading develop settings…",
	importing: "Importing…"
}, 
// src/ui/ImportWindow.tsx
dc = 180, el = "library";
function tl({ report: e }) {
	let { Button: t, notify: n } = Y.ui, r = Y.i18n.useT();
	return /* @__PURE__ */ J.createElement(t, {
		title: r("Copies the format's version and the counts as text, to paste into an issue on this extension's page. It holds no paths, photo names, keywords or collection names."),
		onClick: () => void navigator.clipboard.writeText(e).then(() => n({
			message: r("Report copied"),
			tone: "success"
		}), () => n({
			message: r("The report couldn't be copied. Click in the window and try again."),
			tone: "error"
		}))
	}, r("Copy report"));
}
function X({ controller: e, primary: t = !1 }) {
	let { Button: n } = Y.ui, r = Y.i18n.useT();
	return /* @__PURE__ */ J.createElement(n, {
		variant: t ? "primary" : "secondary",
		onClick: e.startOver
	}, r("Start over"));
}
function nl({ controller: e }) {
	let { Stack: t, Row: n, Text: r, Section: i, Button: a } = Y.ui, o = Y.i18n.useT();
	return /* @__PURE__ */ J.createElement(t, { gap: 16 }, /* @__PURE__ */ J.createElement(i, { title: /* @__PURE__ */ J.createElement(Z, null, o("From a catalogue")) }, /* @__PURE__ */ J.createElement(t, { gap: 12 }, /* @__PURE__ */ J.createElement(r, null, o("Choose the folder that holds your Lightroom catalogue (.lrcat). It is copied first, and never written to.")), /* @__PURE__ */ J.createElement(n, null, /* @__PURE__ */ J.createElement(a, {
		variant: "primary",
		onClick: () => void e.chooseFolder()
	}, o("Choose folder…"))))), /* @__PURE__ */ J.createElement(i, { title: /* @__PURE__ */ J.createElement(Z, null, o("From sidecars")) }, /* @__PURE__ */ J.createElement(t, { gap: 12 }, /* @__PURE__ */ J.createElement(r, null, o("Read the files another program left beside the open folder's photos. They are never written to.")), /* @__PURE__ */ J.createElement(n, { gap: 8 }, /* @__PURE__ */ J.createElement(a, { onClick: () => void e.openSidecars("captureOne") }, o("Capture One settings (.cos)")), /* @__PURE__ */ J.createElement(a, { onClick: () => void e.openSidecars("darktable") }, o("darktable sidecars (.xmp)"))))));
}
function rl({ controller: e, catalogues: t }) {
	let { Stack: n, Row: r, Text: i, Select: a, Button: o } = Y.ui, s = Y.i18n.useT(), [c, l] = J.useState(t[0]);
	return /* @__PURE__ */ J.createElement(n, { gap: 12 }, /* @__PURE__ */ J.createElement(i, null, s("That folder holds several catalogues.")), /* @__PURE__ */ J.createElement(a, {
		ariaLabel: s("Catalogue"),
		value: c,
		onChange: l,
		options: t.map((e) => ({
			value: e,
			label: e
		}))
	}), /* @__PURE__ */ J.createElement(r, { gap: 8 }, /* @__PURE__ */ J.createElement(o, {
		variant: "primary",
		onClick: () => void e.openCatalogue(c)
	}, s("Open")), /* @__PURE__ */ J.createElement(X, { controller: e })));
}
function il({ controller: e, phase: t }) {
	let { Stack: n, Row: r, Text: i, ProgressBar: a, Button: o } = Y.ui, s = Y.i18n.useT(), c = s(uc[t.work]);
	return /* @__PURE__ */ J.createElement(n, { gap: 12 }, /* @__PURE__ */ J.createElement(i, { role: "status" }, c), /* @__PURE__ */ J.createElement(a, {
		value: t.fraction,
		label: c
	}), /* @__PURE__ */ J.createElement(r, null, /* @__PURE__ */ J.createElement(o, { onClick: e.cancel }, s("Cancel"))));
}
function al({ controller: e, phase: t }) {
	let { Stack: n, Row: r, Callout: i } = Y.ui, a = Y.i18n.useT(), { code: o, version: s, missing: c } = t.problem;
	return /* @__PURE__ */ J.createElement(n, { gap: 12 }, /* @__PURE__ */ J.createElement(i, {
		tone: "error",
		role: "alert"
	}, a(lc[o], { version: s || "?" }), c && /* @__PURE__ */ J.createElement("div", null, a("Missing: {names}", { names: c.join(", ") }))), /* @__PURE__ */ J.createElement(r, { gap: 8 }, /* @__PURE__ */ J.createElement(X, {
		controller: e,
		primary: !0
	}), /* @__PURE__ */ J.createElement(tl, { report: t.report })));
}
function ol({ controller: e, phase: t }) {
	let { Stack: n, Row: r, Callout: i } = Y.ui, a = Y.i18n.useT();
	return /* @__PURE__ */ J.createElement(n, { gap: 12 }, /* @__PURE__ */ J.createElement(i, {
		tone: "error",
		role: "alert"
	}, a("It stopped: {reason}", { reason: t.message })), /* @__PURE__ */ J.createElement(r, null, /* @__PURE__ */ J.createElement(X, {
		controller: e,
		primary: !0
	})));
}
function Z({ children: e }) {
	return /* @__PURE__ */ J.createElement("span", {
		role: "heading",
		"aria-level": 3
	}, e);
}
function Q({ name: e, value: t }) {
	let { Row: n, Text: r } = Y.ui;
	return /* @__PURE__ */ J.createElement(n, {
		justify: "space-between",
		gap: 12
	}, /* @__PURE__ */ J.createElement(r, { tone: "secondary" }, e), /* @__PURE__ */ J.createElement(r, { tone: "muted" }, t));
}
function sl({ controller: e, preview: t }) {
	let { Section: n, Stack: r, Row: i, Text: a, Button: o } = Y.ui, s = Y.i18n.useT(), c = [...t.match.roots].sort((e, t) => t.inFolder - e.inFolder);
	return /* @__PURE__ */ J.createElement(n, { title: /* @__PURE__ */ J.createElement(Z, null, s("Folders in the catalogue")) }, /* @__PURE__ */ J.createElement("div", { style: {
		maxHeight: dc,
		overflowY: "auto"
	} }, /* @__PURE__ */ J.createElement(r, { gap: 6 }, c.map((t) => /* @__PURE__ */ J.createElement(i, {
		key: t.id,
		justify: "space-between",
		gap: 12
	}, /* @__PURE__ */ J.createElement("div", { style: {
		flex: 1,
		minWidth: 0
	} }, /* @__PURE__ */ J.createElement(a, {
		truncate: !0,
		title: t.path
	}, t.path)), /* @__PURE__ */ J.createElement(a, { tone: "muted" }, s("{found} of {count} photos found here", {
		found: t.found,
		count: t.photos
	})), /* @__PURE__ */ J.createElement(o, {
		size: "sm",
		title: s("If this folder has moved or its drive has another letter, choose where it is now."),
		"aria-label": s("Locate {folder}", { folder: t.path }),
		onClick: () => void e.locate(t.id)
	}, s("Locate…")))))));
}
function cl({ controller: e, source: t, kind: n, offer: r, on: i }) {
	let { Row: a, Text: o, Checkbox: s } = Y.ui, c = Y.i18n.useT(), l = n === "collections" && r.fresh > 0 && !e.collectionsReady(), u = r.fresh + r.taken === 0, d = n === "develop" ? oc[t] : ac[n], f = [c("{count} photos", { count: r.fresh }), ...r.taken > 0 ? [c(n === "develop" ? "{count} already edited here" : "{count} already set here", { count: r.taken })] : []];
	return /* @__PURE__ */ J.createElement(a, {
		justify: "space-between",
		gap: 12
	}, /* @__PURE__ */ J.createElement(s, {
		checked: i && !u && !l,
		disabled: u || l,
		onChange: (t) => e.pick(n, t),
		label: c(ic[n]),
		title: d && c(d)
	}), /* @__PURE__ */ J.createElement(o, { tone: "muted" }, l ? c("Needs the Collections extension, 1.2.0 or newer") : f.join(" · ")));
}
function ll({ controller: e, state: t, preview: n }) {
	let { Section: r, Stack: i, Row: a, Button: o, Field: s, SegmentedControl: c } = Y.ui, l = Y.i18n.useT(), { kinds: u } = n.tally, { source: d } = n.catalogue, f = W[d], p = f.some((e) => t.picked[e] && u[e].taken > 0), m = u.collections.fresh > 0 && !e.collectionsReady();
	return /* @__PURE__ */ J.createElement(r, { title: /* @__PURE__ */ J.createElement(Z, null, l("What comes across")) }, /* @__PURE__ */ J.createElement(i, { gap: 8 }, f.map((n) => /* @__PURE__ */ J.createElement(cl, {
		key: n,
		controller: e,
		source: d,
		kind: n,
		offer: u[n],
		on: t.picked[n]
	})), m && /* @__PURE__ */ J.createElement(a, { justify: "flex-end" }, /* @__PURE__ */ J.createElement(o, {
		size: "sm",
		onClick: () => Y.extensions.openStore(el)
	}, l("Extensions…"))), p && /* @__PURE__ */ J.createElement(s, { label: l("Photos already edited or set in Safelight") }, /* @__PURE__ */ J.createElement(c, {
		value: t.own,
		onChange: (t) => e.setOwn(t === "replace" ? "replace" : "keep"),
		options: [{
			value: "keep",
			label: l("Keep as they are"),
			title: l("A rating, flag, colour label or edit you made in Safelight stays, and the one from the import is left out.")
		}, {
			value: "replace",
			label: l("Replace"),
			title: l("The rating, flag, colour label or edit from the import takes the place of yours. Masks, spots and other extensions' effects stay. Each edit is one step in the photo's history, so it can be undone.")
		}]
	}))));
}
function ul({ preview: e }) {
	let { Section: t, Stack: n } = Y.ui, r = Y.i18n.useT(), { features: i, unreadableSettings: a } = e.tally, { leftOut: o } = e.catalogue, s = Object.keys(cc).filter((e) => o[e]);
	return /* @__PURE__ */ J.createElement(J.Fragment, null, (i.size > 0 || a > 0) && /* @__PURE__ */ J.createElement(t, { title: /* @__PURE__ */ J.createElement(Z, null, r("Can't come across from these photos")) }, /* @__PURE__ */ J.createElement(n, { gap: 4 }, [...i].map(([e, t]) => /* @__PURE__ */ J.createElement(Q, {
		key: e,
		name: r(sc[e]),
		value: r("{count} photos", { count: t })
	})), a > 0 && /* @__PURE__ */ J.createElement(Q, {
		name: r("Develop settings that couldn't be read"),
		value: r("{count} photos", { count: a })
	}))), s.length > 0 && /* @__PURE__ */ J.createElement(t, { title: /* @__PURE__ */ J.createElement(Z, null, r("Left out altogether")) }, /* @__PURE__ */ J.createElement(n, { gap: 4 }, s.map((e) => /* @__PURE__ */ J.createElement(Q, {
		key: e,
		name: r(cc[e]),
		value: String(o[e])
	})))));
}
function dl({ controller: e, state: t, preview: n }) {
	let { Stack: r, Row: i, Text: a, Button: o, Callout: s } = Y.ui, c = Y.i18n.useT(), { kinds: l } = n.tally, { source: u, photos: d } = n.catalogue;
	return /* @__PURE__ */ J.createElement(r, { gap: 16 }, u !== "catalogue" && /* @__PURE__ */ J.createElement(a, null, c("{count} photos here have a sidecar", { count: d.length })), !n.folderOpen && /* @__PURE__ */ J.createElement(s, { tone: "warning" }, c("Open the folder your photos are in, then import. This window keeps the catalogue meanwhile.")), u === "catalogue" && n.folderOpen && n.match.pairs.length === 0 && /* @__PURE__ */ J.createElement(s, { tone: "warning" }, c("None of the catalogue's photos are in the open folder. Open the folder they are in, or locate the one that moved.")), u === "catalogue" && /* @__PURE__ */ J.createElement(sl, {
		controller: e,
		preview: n
	}), /* @__PURE__ */ J.createElement(ll, {
		controller: e,
		state: t,
		preview: n
	}), /* @__PURE__ */ J.createElement(ul, { preview: n }), /* @__PURE__ */ J.createElement(i, { gap: 8 }, /* @__PURE__ */ J.createElement(o, {
		variant: "primary",
		disabled: !W[u].some((n) => t.picked[n] && l[n].fresh + (t.own === "replace" ? l[n].taken : 0) > 0 && (n !== "collections" || e.collectionsReady())),
		onClick: () => void e.run()
	}, c("Import")), /* @__PURE__ */ J.createElement(tl, { report: n.report }), /* @__PURE__ */ J.createElement(X, { controller: e })));
}
function eu({ controller: e, result: t }) {
	let { Stack: n, Row: r, Button: i, Callout: a } = Y.ui, o = Y.i18n.useT();
	return /* @__PURE__ */ J.createElement(n, { gap: 12 }, /* @__PURE__ */ J.createElement(a, {
		tone: t.stopped || t.refused.length > 0 ? "warning" : "success",
		role: "status"
	}, t.stopped ? o("Stopped. What had come across by then stays.") : o("The import is done.")), /* @__PURE__ */ J.createElement(n, { gap: 4 }, /* @__PURE__ */ J.createElement(Q, {
		name: o("Ratings, flags, colour labels and keywords"),
		value: o("{count} photos", { count: t.metadata })
	}), /* @__PURE__ */ J.createElement(Q, {
		name: o("Develop settings"),
		value: o("{count} photos", { count: t.developed })
	}), t.kept > 0 && /* @__PURE__ */ J.createElement(Q, {
		name: o("Edits kept as they were"),
		value: o("{count} photos", { count: t.kept })
	}), t.collections > 0 && /* @__PURE__ */ J.createElement(Q, {
		name: o("Collections"),
		value: String(t.collections)
	}), t.refused.map(({ name: e, reason: t }) => /* @__PURE__ */ J.createElement(Q, {
		key: e,
		name: e,
		value: t
	}))), /* @__PURE__ */ J.createElement(r, { gap: 8 }, /* @__PURE__ */ J.createElement(i, { onClick: () => void e.back() }, o("Back to the preview"))));
}
function tu({ controller: e, state: t }) {
	let { phase: n } = t;
	switch (n.name) {
		case "start": return /* @__PURE__ */ J.createElement(nl, { controller: e });
		case "choose": return /* @__PURE__ */ J.createElement(rl, {
			controller: e,
			catalogues: n.catalogues
		});
		case "working": return /* @__PURE__ */ J.createElement(il, {
			controller: e,
			phase: n
		});
		case "problem": return /* @__PURE__ */ J.createElement(al, {
			controller: e,
			phase: n
		});
		case "failed": return /* @__PURE__ */ J.createElement(ol, {
			controller: e,
			phase: n
		});
		case "preview": return /* @__PURE__ */ J.createElement(dl, {
			controller: e,
			state: t,
			preview: n.preview
		});
		case "done": return /* @__PURE__ */ J.createElement(eu, {
			controller: e,
			result: n.result
		});
	}
}
// src/index.tsx
var nu = "catalogue-import", ru = `${nu}.window`, iu = 110, $ = null;
function au(e, t = () => new Worker(e.assetUrl("dist/catalogue-worker.js"), { type: "module" })) {
	(function(e) {
		Y = e, J = e.react;
	})(e), $ = function(e, t) {
		let n = (
		// src/worker/client.ts
		function(e) {
			let t = null, n = 1, r = /* @__PURE__ */ new Map();
			function i(e) {
				t?.terminate(), t = null;
				for (let { reject: t } of r.values()) t(e);
				r.clear();
			}
			return {
				call: (a, o) => new Promise((s, c) => {
					t ??= function() {
						let t = e();
						return t.onmessage = ({ data: e }) => {
							let t = r.get(e.id);
							t && (r.delete(e.id), "answer" in e ? t.resolve(e.answer) : t.reject("problem" in e ? new m(e.problem) : Error(e.error)));
						}, t.onerror = (e) => {
							e.preventDefault(), i(Error(e.message || "the catalogue reader couldn't start"));
						}, t.onmessageerror = () => i(/* @__PURE__ */ Error("an answer from the catalogue reader couldn't be read")), t;
					}();
					let l = n++;
					r.set(l, {
						resolve: s,
						reject: c
					}), t.postMessage({
						id: l,
						call: a,
						...o
					});
				}),
				close: () => i(new DOMException("The catalogue was closed.", "AbortError"))
			};
		})(t), r = e.stores.create(() => ({
			phase: { name: "start" },
			picked: io,
			own: "keep"
		})), { useCatalogStore: i, useProjectStore: o } = e.stores, u = null, d = null, f = null, p = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), g = null, _, v = (e) => r.setState({ phase: e }), y = (e, t) => (n) => {
			t.aborted || v({
				name: "working",
				work: e,
				fraction: n
			});
		}, b = (t) => e.catalog.editedAt(t) !== void 0, x = () => e.commands.list().some((e) => e.name === us && e.extensionId === ls && e.subcommands.some((e) => e.name === "add"));
		async function S(e) {
			g?.abort();
			let t = new AbortController();
			g = t;
			try {
				let n = await e(t.signal);
				g === t && v(n);
			} catch (e) {
				if (g !== t) return;
				nc(e) ? v({ name: "start" }) : e instanceof m ? v({
					name: "problem",
					problem: e.problem,
					report: cs(e.problem, "1.1.0")
				}) : (console.error("[catalogue-import]", e), v({
					name: "failed",
					message: rc(e)
				}));
			} finally {
				g === t && (g = null);
			}
		}
		let ee = ({ listed: t, photo: n }) => ({
			id: t.id,
			raw: e.library.isRawName(n.filename),
			orientation: t.orientation,
			exifOrientation: n.exif.orientation,
			rotation: n.rotation,
			aspect: n.width > 0 && n.height > 0 ? n.width / n.height : 0
		}), C = ({ id: e, rotation: t, aspect: n }) => `${e} ${t} ${n}`;
		async function te(e, t, n) {
			let r = t.map(ee), i = r.filter((e) => !p.has(C(e)));
			for (let t = 0; t < i.length; t += ec) {
				y("surveying", n)(t / i.length);
				let r = i.slice(t, t + ec), a = await e.survey(r);
				n.throwIfAborted();
				let o = new Map(a.surveys.map((e) => [e.id, e]));
				for (let e of r) p.set(C(e), o.get(e.id) ?? {
					id: e.id,
					edited: !1,
					features: [],
					unreadable: !1
				});
				for (let [e, t] of a.unknown) h.set(e, (h.get(e) ?? 0) + t);
			}
			return new Map(r.map((e) => [e.id, p.get(C(e))]));
		}
		let w = () => e.settings.get(ds, {});
		function T() {
			let { root: t } = o.getState();
			return t ? e.project.pathOf(t) : null;
		}
		async function E(e, t, n) {
			let r = w(), a = new Map(e.roots.flatMap(({ id: e, path: t }) => r[t] === void 0 ? [] : [[e, r[t]]])), o = T(), s = es(e, o ?? "", o === null ? [] : i.getState().photos, a), c = function(e, t, n, r) {
				let i = () => ({
					fresh: 0,
					taken: 0
				}), a = {
					develop: i(),
					ratings: i(),
					flags: i(),
					labels: i(),
					keywords: i(),
					collections: i()
				}, o = /* @__PURE__ */ new Map(), s = 0;
				for (let n of e) {
					for (let [e, t] of Object.entries(oo(n))) t !== "same" && a[e][t]++;
					let e = t.get(n.listed.id);
					if (e) {
						e.edited && a.develop[r(n.photo.id) ? "taken" : "fresh"]++, e.unreadable && s++;
						for (let t of e.features) o.set(t, (o.get(t) ?? 0) + 1);
					}
				}
				let c = new Map(e.map(({ listed: e, photo: t }) => [e.id, t])), l = n.map(({ name: e, photos: t }) => ({
					name: e,
					photos: t.flatMap((e) => c.get(e) ?? [])
				})).filter(({ photos: e }) => e.length > 0);
				return a.collections.fresh = new Set(l.flatMap(({ photos: e }) => e.map((e) => e.id))).size, {
					kinds: a,
					features: new Map(ue.flatMap((e) => o.has(e) ? [[e, o.get(e)]] : [])),
					unreadableSettings: s,
					collections: l
				};
			}(s.pairs, await te(t, s.pairs, n), e.collections, b);
			return {
				name: "preview",
				preview: {
					folderOpen: o !== null,
					catalogue: e,
					match: s,
					tally: c,
					report: ss({
						catalogue: e,
						match: s,
						tally: c,
						unknown: h,
						extensionVersion: "1.1.0"
					})
				}
			};
		}
		async function D(e, t) {
			p = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map();
			let n = y(e.work, t);
			n(0);
			let r = await e.load(t, n);
			return t.throwIfAborted(), d = e, f = r, E(r, e, t);
		}
		let O = async () => {
			let e = f, t = d;
			e && t && await S((n) => e.source === "catalogue" ? E(e, t, n) : D(t, n));
		};
		function k() {
			d = null, f = null, r.setState({ own: "keep" });
		}
		let ne = () => {
			let e = T();
			return e === null ? null : {
				root: e,
				photos: i.getState().photos
			};
		};
		async function A(t) {
			let r = u;
			r && (k(), await S((i) => D({
				work: "copying",
				async load(a, o) {
					let c = await s(r, t, e.files.readRange, {
						signal: i,
						onProgress: o
					});
					i.throwIfAborted(), y("reading", i)(0);
					let l = new URL(e.assetUrl("dist/sqlite3.wasm"), location.href).href;
					return n.call("open", {
						copy: c,
						wasm: l
					});
				},
				survey: (e) => n.call("survey", { photos: e }),
				edits: (e) => n.call("edits", { photos: e })
			}, i)));
		}
		let j = null, re = () => f !== null && f.source !== "catalogue", M = () => re() ? e.i18n.t("import from sidecars") : e.i18n.t("import from a catalogue"), ie = {
			photo: (e) => function() {
				let { photos: e } = i.getState();
				return j?.photos !== e && (j = {
					photos: e,
					byId: new Map(e.map((e) => [e.id, e]))
				}), j.byId;
			}().get(e),
			isEdited: b,
			defaults: () => e.develop.normalizeParams({}),
			beforeBatch: (t) => e.catalog.beforeBatch(M(), t),
			setFields: (t) => e.catalog.groupUndo(M(), () => i.getState().restorePhotoFields(t)),
			applyEdits: (t) => e.catalog.applyParamPatches(t, re() ? "Sidecar import" : "Catalogue import"),
			async addToCollection(t, n) {
				let r = () => {};
				await e.commands.run(us, {
					words: ["add", t],
					photos: n,
					print: r,
					info: r,
					warn: r,
					progress: () => ({
						update: r,
						done: r
					})
				});
			},
			edits: async (e) => new Map(await d?.edits(e.map(ee)))
		}, ae = i.subscribe((e, t) => {
			e.photos.length !== t.photos.length && r.getState().phase.name === "preview" && (clearTimeout(_), _ = setTimeout(() => {
				r.getState().phase.name === "preview" && O();
			}, tc));
		});
		return {
			store: r,
			openCatalogue: A,
			openSidecars: async function(e) {
				k(), await S((t) => D(function(e, t) {
					let n = null;
					async function* r(e) {
						for (let t of e) {
							let e = n?.byId.get(t.id);
							e && (yield [t, await e.develop(t)]);
						}
					}
					return {
						work: "sidecars",
						async load(r, i) {
							let a = t();
							if (!a) throw new m({ code: "no-folder" });
							return n = await ro(e, a.root, a.photos, r, i), n.catalogue;
						},
						survey: (e) => c(r(e)),
						edits: (e) => l(r(e))
					};
				}(e, ne), t));
			},
			collectionsReady: x,
			async chooseFolder() {
				let t = await e.project.pickDirectory("catalogue-import");
				if (!t) return;
				u = t;
				let n;
				await S(async () => {
					let e = await a(t);
					if (e.length === 0) throw new m({ code: "no-catalogue" });
					return e.length > 1 ? {
						name: "choose",
						catalogues: e
					} : ([n] = e, {
						name: "working",
						work: "copying",
						fraction: 0
					});
				}), n !== void 0 && await A(n);
			},
			pick: (e, t) => r.setState(({ picked: n }) => ({ picked: {
				...n,
				[e]: t
			} })),
			setOwn: (e) => r.setState({ own: e }),
			async locate(t) {
				let n = f?.roots.find(({ id: e }) => e === t);
				if (!n) return;
				let r = await e.project.pickDirectory("catalogue-import-root"), i = r && e.project.pathOf(r);
				i && (e.settings.set(ds, {
					...w(),
					[n.path]: i
				}), await O());
			},
			async run() {
				let { phase: e, picked: t, own: n } = r.getState();
				if (e.name !== "preview") return;
				let { match: i, tally: a } = e.preview;
				await S(async (e) => {
					let o = y("importing", e);
					o(0);
					let s = {
						pairs: i.pairs,
						collections: a.collections,
						picked: {
							...t,
							collections: t.collections && x()
						},
						own: n
					}, c = await uo(ie, s, e, o);
					return r.setState({ own: "keep" }), {
						name: "done",
						result: c
					};
				});
			},
			cancel: () => g?.abort(),
			back: O,
			startOver() {
				g?.abort(), g = null, k(), v({ name: "start" });
			},
			dispose() {
				ae(), clearTimeout(_), g?.abort(), g = null, n.close();
			}
		};
	}(e, t), e.registerWindow({
		id: ru,
		title: "Import a catalogue",
		component: function(e) {
			return function() {
				let t = e.store();
				return /* @__PURE__ */ J.createElement("div", { style: {
					padding: 16,
					height: "100%",
					overflowY: "auto",
					color: Y.ui.tokens.textPrimary
				} }, /* @__PURE__ */ J.createElement(tu, {
					controller: e,
					state: t
				}));
			};
		}($)
	}), e.registerSlot({
		id: `${nu}.button`,
		slot: "library-toolbar",
		order: iu,
		component: function() {
			let t = e.i18n.useT();
			return /* @__PURE__ */ J.createElement(e.ui.ToolbarButton, {
				title: t("Bring ratings, keywords, collections and edits across from a Lightroom catalogue (.lrcat) or from sidecars"),
				onClick: () => e.windows.toggle(ru)
			}, t("Import catalogue…"));
		}
	});
}
function ou() {
	$?.dispose(), $ = null;
}
export { ru as WINDOW_ID, au as activate, ou as deactivate };

//# sourceMappingURL=index.js.map