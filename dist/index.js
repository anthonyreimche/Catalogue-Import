var 
// src/catalogue/types.ts
u = class extends Error {
	problem;
	constructor(e) {
		super(e.code), this.problem = e, this.name = "CatalogueError";
	}
}, 
// src/catalogue/copy.ts
d = 33554432, f = /\.lrcat$/i, p = [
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
	return (await i(e)).filter((e) => f.test(e)).sort((e, t) => e.localeCompare(t));
}
async function o(e, t) {
	let n = new Set(p.map((e) => (t + e).toLowerCase()));
	if ((await i(e)).some((e) => n.has(e.toLowerCase()))) throw new u({ code: "in-use" });
}
async function s(e, t, n, { signal: r, onProgress: i, rangeBytes: a = d } = {}) {
	await o(e, t);
	let s = await e.getFileHandle(t), c = [], l = null, f = 0;
	do {
		r?.throwIfAborted();
		let e = await n(s, f, l ? Math.min(l.size, f + a) : a);
		if (l ??= e, e.size !== l.size || e.lastModified !== l.lastModified || e.data.length === 0 && f < l.size) throw new u({ code: "changed" });
		c.push(new Blob([e.data])), f += e.data.length, i?.(l.size === 0 ? 1 : f / l.size);
	} while (f < l.size);
	return await o(e, t), new Blob(c);
}
var c = /* @__PURE__ */ "exposure.contrast.highlights.shadows.whites.blacks.texture.clarity.dehaze.vibrance.saturation.sharpening.sharpenRadius.sharpenDetail.sharpenMasking.luminanceNR.luminanceNRDetail.luminanceNRContrast.colorNR.colorNRDetail.colorNRSmoothness.straighten.crop.hsl.toneCurve.colorGrading.vignette.grain.temperature.tint".split("."), 
// src/develop/features.ts
l = [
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
], e = [
	"PerspectiveVertical",
	"PerspectiveHorizontal",
	"PerspectiveRotate",
	"PerspectiveAspect",
	"PerspectiveX",
	"PerspectiveY",
	"PerspectiveUpright"
], t = [
	"LensProfileEnable",
	"LensManualDistortionAmount",
	"VignetteAmount",
	"DefringePurpleAmount",
	"DefringeGreenAmount"
], n = [
	"ParametricShadows",
	"ParametricDarks",
	"ParametricLights",
	"ParametricHighlights"
], r = [
	"ShadowTint",
	"RedHue",
	"RedSaturation",
	"GreenHue",
	"GreenSaturation",
	"BlueHue",
	"BlueSaturation"
], m = [
	"Red",
	"Orange",
	"Yellow",
	"Green",
	"Aqua",
	"Blue",
	"Purple",
	"Magenta"
].map((e) => `GrayMixer${e}`), h = ["IncrementalTemperature", "IncrementalTint"], g = [
	...e,
	...t,
	...n,
	...r,
	...m,
	...h,
	"PerspectiveScale",
	"ConvertToGrayscale",
	"CameraProfile",
	"HDREditMode",
	"ProcessVersion"
], _ = [
	"Red",
	"Orange",
	"Yellow",
	"Green",
	"Aqua",
	"Blue",
	"Purple",
	"Magenta"
], v = [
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
	].flatMap((e) => _.map((t) => `${e}Adjustment${t}`)),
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
], y = /* @__PURE__ */ "AllowFastRender.AlreadyApplied.AsShotTemperature.AsShotTint.AutoBrightness.AutoContrast.AutoExposure.AutoGrayscaleMix.AutoLateralCA.AutoShadows.AutoTone.AutoToneDigest.AutoToneDigestNoSat.AutoWhiteVersion.Brightness.CameraProfileDigest.ChromaticAberrationB.ChromaticAberrationR.ColorGradeBlending.Contrast.CropConstrainAspectRatio.CropConstrainToWarp.CropUnitsPerInch.CustomTemperature.CustomTint.Defringe.DefringeGreenHueHi.DefringeGreenHueLo.DefringePurpleHueHi.DefringePurpleHueLo.EnableCalibration.EnableCircularGradientBasedCorrections.EnableColorAdjustments.EnableDetail.EnableEffects.EnableGradientBasedCorrections.EnableGrayscaleMix.EnableLensCorrections.EnableMaskGroupBasedCorrections.EnablePaintBasedCorrections.EnableRedEye.EnableRetouch.EnableSplitToning.EnableToneCurve.EnableTransform.FillLight.GrainSeed.HasCrop.HasSettings.HighlightRecovery.HueAdjustment.InternalAutoLateralCA.LensManualDistortionAmount.LensProfileChromaticAberrationScale.LensProfileDigest.LensProfileDistortionScale.LensProfileFilename.LensProfileIsEmbedded.LensProfileName.LensProfileSetup.LensProfileVignettingScale.OverrideLookVignette.ParametricHighlightSplit.ParametricMidtoneSplit.ParametricShadowSplit.PostCropVignetteStyle.RawFileName.Shadows.SplitToningBalance.ToneCurve.ToneCurveBlue.ToneCurveGreen.ToneCurveName.ToneCurveName2012.ToneCurveRed.ToneMapStrength.UprightCenterMode.UprightCenterNormX.UprightCenterNormY.UprightFocalLength35mm.UprightFocalMode.UprightFourSegmentsCount.UprightPreview.UprightTransformCount.UprightVersion.Version.VignetteMidpoint".split(".");
[
	...g,
	...v,
	...y
];
// src/import/plan.ts
var b = [
	"develop",
	"ratings",
	"flags",
	"labels",
	"keywords",
	"collections"
], ee = {
	develop: !0,
	ratings: !0,
	flags: !0,
	labels: !0,
	keywords: !0,
	collections: !0
};
function x(e, t, n) {
	return e === n || e === t ? "same" : t === n ? "fresh" : "taken";
}
var S = ({ listed: e, photo: t }) => ({
	ratings: x(e.rating, t.rating, 0),
	flags: x(e.flag, t.flag, "none"),
	labels: x(e.label, t.colorLabel, "none"),
	keywords: e.keywords.every((e) => t.keywords.includes(e)) ? "same" : "fresh"
});
function C(e, t, n) {
	let { listed: r, photo: i } = e, a = S(e), o = (e) => t[e] && (a[e] === "fresh" || a[e] === "taken" && n === "replace"), s = {
		...o("ratings") && { rating: r.rating },
		...o("flags") && { flag: r.flag },
		...o("labels") && { colorLabel: r.label },
		...o("keywords") && { keywords: [.../* @__PURE__ */ new Set([...i.keywords, ...r.keywords])] }
	};
	return Object.keys(s).length > 0 ? s : null;
}
// src/import/apply.ts
var w = 200;
function T(e, t) {
	return {
		...Object.fromEntries(c.flatMap((e) => e in t ? [[e, t[e]]] : [])),
		temperature: e.exif.colorTemperature ?? t.temperature
	};
}
async function te(e, { pairs: t, collections: n, picked: r, own: i }, a, o) {
	let s = {
		metadata: 0,
		developed: 0,
		kept: 0,
		collections: 0,
		refused: [],
		stopped: !1
	}, c = r.develop ? Math.ceil(t.length / w) : 0, l = r.collections ? n : [], u = 1 + c + l.length, d = 0, f = () => o(++d / u), p = (t) => t.flatMap(({ listed: t, photo: n }) => {
		let r = e.photo(n.id);
		return r ? [{
			listed: t,
			photo: r
		}] : [];
	});
	await e.beforeBatch(t.map(({ photo: e }) => e.id));
	let m = /* @__PURE__ */ new Map();
	for (let e of p(t)) {
		let t = C(e, r, i);
		t && m.set(e.photo.id, t);
	}
	m.size > 0 && await e.setFields(m), s.metadata = m.size, f();
	for (let n = 0; n < c; n++) {
		if (a.aborted) return {
			...s,
			stopped: !0
		};
		let r = n * w, o = p(t.slice(r, r + w)), c = await e.edits(o), l = [];
		for (let { listed: t, photo: n } of o) {
			let r = c.get(t.id);
			r && (e.isEdited(n.id) ? i === "replace" ? l.push({
				photoId: n.id,
				params: {
					...T(n, e.defaults()),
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
var E = (e) => e.replaceAll("\\", "/").replace(/\/+$/, "").normalize("NFC"), D = (e) => e.toLowerCase();
function ne(e, t, n, r = /* @__PURE__ */ new Map()) {
	let i = `${E(t)}/`, a = function(e) {
		let t = /* @__PURE__ */ new Map();
		for (let n of e) {
			if (n.copyOf !== void 0) continue;
			let e = D(E(n.relPath)), r = t.get(e);
			r ? r.push(n) : t.set(e, [n]);
		}
		return (e) => {
			let n = t.get(D(e));
			return !n || n.length === 1 ? n?.[0] : n.find((t) => E(t.relPath) === e);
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
		let n = `${E(e.path)}/${E(t.path)}`;
		if (!D(n).startsWith(D(i))) continue;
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
var O = [
	["virtualCopies", "virtual copies"],
	["videos", "videos"],
	["incomplete", "photos without a file or folder record"],
	["smartCollections", "smart collections"],
	["otherCollections", "other collections"],
	["namedLabels", "colour labels named after no colour"],
	["unreadable", "ratings and flags with an unknown value"]
], k = /^[A-D]{2}$/, A = /^\d{1,10}$/, j = (e, t) => [`Catalogue Import ${e} report`, `Catalogue version: ${t === void 0 ? "none" : A.test(t) ? t : "not a number"}`], M = (e, t) => {
	let n = [...t].map(([e, t]) => `  ${e}: ${t}`);
	return n.length > 0 ? [e, ...n] : [];
};
function re({ photos: e }) {
	let t = /* @__PURE__ */ new Map(), n = 0;
	for (let { orientation: r } of e) k.test(r) ? t.set(r, (t.get(r) ?? 0) + 1) : n++;
	return [...[...t].sort(([, e], [, t]) => t - e).map(([e, t]) => `${e} ${t}`), ...n > 0 ? [`other ${n}`] : []].join(", ") || "none";
}
function N({ catalogue: e, match: t, tally: n, unknown: r, extensionVersion: i }) {
	let { photos: a, roots: o, collections: s, leftOut: c } = e, l = (e) => a.filter(e).length;
	return `${[
		...j(i, e.version),
		"",
		"In the catalogue",
		`  photos: ${a.length}`,
		`  root folders: ${o.length}`,
		`  collections: ${s.length}`,
		`  with a rating: ${l((e) => e.rating > 0)}, a flag: ${l((e) => e.flag !== "none")}, a colour label: ${l((e) => e.label !== "none")}, keywords: ${l((e) => e.keywords.length > 0)}`,
		`  orientations: ${re(e)}`,
		...M("Left out", O.flatMap(([e, t]) => c[e] > 0 ? [[t, c[e]]] : [])),
		"",
		"In the open folder",
		`  photos listed there: ${t.roots.reduce((e, t) => e + t.inFolder, 0)}, found: ${t.pairs.length}`,
		`  root folders with photos there: ${t.roots.filter((e) => e.inFolder > 0).length}`,
		...M("To bring across (new, already set in Safelight)", b.map((e) => [e, `${n.kinds[e].fresh}, ${n.kinds[e].taken}`])),
		...M("Can't be mapped (photos)", n.features),
		...n.unreadableSettings > 0 ? [`Settings that couldn't be read (photos): ${n.unreadableSettings}`] : [],
		...M("Settings not recognized (photos)", [...r].sort(([, e], [, t]) => t - e))
	].join("\n")}
`;
}
function P({ code: e, version: t, missing: n }, r) {
	return `${[
		...j(r, t),
		`Not read: ${e}`,
		...n ? [`Missing: ${n.join(", ")}`] : []
	].join("\n")}
`;
}
// src/import/controller.ts
var ie = "com.safelight.collections", F = "collections", I = "movedFolders", L = 500, ae = 500, oe = (e) => e instanceof DOMException && e.name === "AbortError", se = (e) => e instanceof Error ? e.message : String(e), 
// src/rt.ts
R, z, 
// src/ui/words.ts
B = {
	develop: "Develop settings",
	ratings: "Ratings",
	flags: "Flags",
	labels: "Colour labels",
	keywords: "Keywords",
	collections: "Collections"
}, V = {
	develop: "Tone, colour, curve, detail, vignette, grain and crop, as far as Safelight has the same control. The look is close, not identical.",
	keywords: "Added to the keywords a photo already has.",
	collections: "A collection inside a set is named after both, such as “Travel / Iceland”."
}, H = {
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
	autoTone: "Auto tone values that were never worked out"
}, U = {
	virtualCopies: "Virtual copies",
	videos: "Videos",
	incomplete: "Photos without a file or folder record",
	smartCollections: "Smart collections",
	otherCollections: "Quick, print, book and other special collections",
	namedLabels: "Colour labels with a name of their own",
	unreadable: "Ratings and flags that couldn't be read"
}, W = {
	"no-catalogue": "There is no catalogue (.lrcat) in that folder.",
	"in-use": "The catalogue is open in another program, or it wasn't closed properly. Close it there, opening it first if you need to, then try again.",
	changed: "The catalogue changed while it was being copied. Close the program that is using it, then try again.",
	"not-a-catalogue": "That file isn't a catalogue.",
	"unknown-version": "This catalogue's version ({version}) isn't one this import knows, so nothing was read from it.",
	"unknown-layout": "This catalogue isn't laid out as this import expects, so nothing was read from it.",
	damaged: "The catalogue is damaged. Open it in the program it came from to repair it, then try again."
}, G = {
	copying: "Copying the catalogue…",
	reading: "Reading the catalogue…",
	surveying: "Reading develop settings…",
	importing: "Importing…"
}, 
// src/ui/ImportWindow.tsx
ce = 180, le = "library";
function K({ report: e }) {
	let { Button: t, notify: n } = z.ui, r = z.i18n.useT();
	return /* @__PURE__ */ R.createElement(t, {
		title: r("Copies the catalogue's version and counts as text, to paste into an issue on this extension's page. It holds no paths, photo names, keywords or collection names."),
		onClick: () => void navigator.clipboard.writeText(e).then(() => n({
			message: r("Report copied"),
			tone: "success"
		}), () => n({
			message: r("The report couldn't be copied. Click in the window and try again."),
			tone: "error"
		}))
	}, r("Copy report"));
}
function q({ controller: e, primary: t = !1, again: n = !0 }) {
	let { Button: r } = z.ui, i = z.i18n.useT();
	return /* @__PURE__ */ R.createElement(r, {
		variant: t ? "primary" : "secondary",
		onClick: () => void e.chooseFolder()
	}, i(n ? "Choose another folder…" : "Choose folder…"));
}
function ue({ controller: e }) {
	let { Stack: t, Row: n, Text: r } = z.ui, i = z.i18n.useT();
	return /* @__PURE__ */ R.createElement(t, { gap: 12 }, /* @__PURE__ */ R.createElement(r, null, i("Choose the folder that holds your Lightroom catalogue (.lrcat). It is copied first, and never written to.")), /* @__PURE__ */ R.createElement(n, null, /* @__PURE__ */ R.createElement(q, {
		controller: e,
		primary: !0,
		again: !1
	})));
}
function de({ controller: e, catalogues: t }) {
	let { Stack: n, Row: r, Text: i, Select: a, Button: o } = z.ui, s = z.i18n.useT(), [c, l] = R.useState(t[0]);
	return /* @__PURE__ */ R.createElement(n, { gap: 12 }, /* @__PURE__ */ R.createElement(i, null, s("That folder holds several catalogues.")), /* @__PURE__ */ R.createElement(a, {
		ariaLabel: s("Catalogue"),
		value: c,
		onChange: l,
		options: t.map((e) => ({
			value: e,
			label: e
		}))
	}), /* @__PURE__ */ R.createElement(r, { gap: 8 }, /* @__PURE__ */ R.createElement(o, {
		variant: "primary",
		onClick: () => void e.openCatalogue(c)
	}, s("Open")), /* @__PURE__ */ R.createElement(q, { controller: e })));
}
function et({ controller: e, phase: t }) {
	let { Stack: n, Row: r, Text: i, ProgressBar: a, Button: o } = z.ui, s = z.i18n.useT(), c = s(G[t.work]);
	return /* @__PURE__ */ R.createElement(n, { gap: 12 }, /* @__PURE__ */ R.createElement(i, { role: "status" }, c), /* @__PURE__ */ R.createElement(a, {
		value: t.fraction,
		label: c
	}), /* @__PURE__ */ R.createElement(r, null, /* @__PURE__ */ R.createElement(o, { onClick: e.cancel }, s("Cancel"))));
}
function tt({ controller: e, phase: t }) {
	let { Stack: n, Row: r, Callout: i } = z.ui, a = z.i18n.useT(), { code: o, version: s, missing: c } = t.problem;
	return /* @__PURE__ */ R.createElement(n, { gap: 12 }, /* @__PURE__ */ R.createElement(i, {
		tone: "error",
		role: "alert"
	}, a(W[o], { version: s || "?" }), c && /* @__PURE__ */ R.createElement("div", null, a("Missing: {names}", { names: c.join(", ") }))), /* @__PURE__ */ R.createElement(r, { gap: 8 }, /* @__PURE__ */ R.createElement(q, {
		controller: e,
		primary: !0
	}), /* @__PURE__ */ R.createElement(K, { report: t.report })));
}
function nt({ controller: e, phase: t }) {
	let { Stack: n, Row: r, Callout: i } = z.ui, a = z.i18n.useT();
	return /* @__PURE__ */ R.createElement(n, { gap: 12 }, /* @__PURE__ */ R.createElement(i, {
		tone: "error",
		role: "alert"
	}, a("It stopped: {reason}", { reason: t.message })), /* @__PURE__ */ R.createElement(r, null, /* @__PURE__ */ R.createElement(q, {
		controller: e,
		primary: !0
	})));
}
function J({ children: e }) {
	return /* @__PURE__ */ R.createElement("span", {
		role: "heading",
		"aria-level": 3
	}, e);
}
function Y({ name: e, value: t }) {
	let { Row: n, Text: r } = z.ui;
	return /* @__PURE__ */ R.createElement(n, {
		justify: "space-between",
		gap: 12
	}, /* @__PURE__ */ R.createElement(r, { tone: "secondary" }, e), /* @__PURE__ */ R.createElement(r, { tone: "muted" }, t));
}
function rt({ controller: e, preview: t }) {
	let { Section: n, Stack: r, Row: i, Text: a, Button: o } = z.ui, s = z.i18n.useT(), c = [...t.match.roots].sort((e, t) => t.inFolder - e.inFolder);
	return /* @__PURE__ */ R.createElement(n, { title: /* @__PURE__ */ R.createElement(J, null, s("Folders in the catalogue")) }, /* @__PURE__ */ R.createElement("div", { style: {
		maxHeight: ce,
		overflowY: "auto"
	} }, /* @__PURE__ */ R.createElement(r, { gap: 6 }, c.map((t) => /* @__PURE__ */ R.createElement(i, {
		key: t.id,
		justify: "space-between",
		gap: 12
	}, /* @__PURE__ */ R.createElement("div", { style: {
		flex: 1,
		minWidth: 0
	} }, /* @__PURE__ */ R.createElement(a, {
		truncate: !0,
		title: t.path
	}, t.path)), /* @__PURE__ */ R.createElement(a, { tone: "muted" }, s("{found} of {count} photos found here", {
		found: t.found,
		count: t.photos
	})), /* @__PURE__ */ R.createElement(o, {
		size: "sm",
		title: s("If this folder has moved or its drive has another letter, choose where it is now."),
		"aria-label": s("Locate {folder}", { folder: t.path }),
		onClick: () => void e.locate(t.id)
	}, s("Locate…")))))));
}
function it({ controller: e, kind: t, offer: n, on: r }) {
	let { Row: i, Text: a, Checkbox: o } = z.ui, s = z.i18n.useT(), c = t === "collections" && n.fresh > 0 && !e.collectionsReady(), l = n.fresh + n.taken === 0, u = V[t], d = [s("{count} photos", { count: n.fresh }), ...n.taken > 0 ? [s(t === "develop" ? "{count} already edited here" : "{count} already set here", { count: n.taken })] : []];
	return /* @__PURE__ */ R.createElement(i, {
		justify: "space-between",
		gap: 12
	}, /* @__PURE__ */ R.createElement(o, {
		checked: r && !l && !c,
		disabled: l || c,
		onChange: (n) => e.pick(t, n),
		label: s(B[t]),
		title: u && s(u)
	}), /* @__PURE__ */ R.createElement(a, { tone: "muted" }, c ? s("Needs the Collections extension, 1.2.0 or newer") : d.join(" · ")));
}
function at({ controller: e, state: t, preview: n }) {
	let { Section: r, Stack: i, Row: a, Button: o, Field: s, SegmentedControl: c } = z.ui, l = z.i18n.useT(), { kinds: u } = n.tally, d = b.some((e) => t.picked[e] && u[e].taken > 0), f = u.collections.fresh > 0 && !e.collectionsReady();
	return /* @__PURE__ */ R.createElement(r, { title: /* @__PURE__ */ R.createElement(J, null, l("What comes across")) }, /* @__PURE__ */ R.createElement(i, { gap: 8 }, b.map((n) => /* @__PURE__ */ R.createElement(it, {
		key: n,
		controller: e,
		kind: n,
		offer: u[n],
		on: t.picked[n]
	})), f && /* @__PURE__ */ R.createElement(a, { justify: "flex-end" }, /* @__PURE__ */ R.createElement(o, {
		size: "sm",
		onClick: () => z.extensions.openStore(le)
	}, l("Extensions…"))), d && /* @__PURE__ */ R.createElement(s, { label: l("Photos already edited or set in Safelight") }, /* @__PURE__ */ R.createElement(c, {
		value: t.own,
		onChange: (t) => e.setOwn(t === "replace" ? "replace" : "keep"),
		options: [{
			value: "keep",
			label: l("Keep as they are"),
			title: l("A rating, flag, colour label or edit you made in Safelight stays, and the catalogue's is left out.")
		}, {
			value: "replace",
			label: l("Replace"),
			title: l("The catalogue's rating, flag, colour label or edit takes the place of yours. Masks, spots and other extensions' effects stay. Each edit is one step in the photo's history, so it can be undone.")
		}]
	}))));
}
function ot({ preview: e }) {
	let { Section: t, Stack: n } = z.ui, r = z.i18n.useT(), { features: i, unreadableSettings: a } = e.tally, { leftOut: o } = e.catalogue, s = Object.keys(U).filter((e) => o[e] > 0);
	return /* @__PURE__ */ R.createElement(R.Fragment, null, (i.size > 0 || a > 0) && /* @__PURE__ */ R.createElement(t, { title: /* @__PURE__ */ R.createElement(J, null, r("Can't come across from these photos")) }, /* @__PURE__ */ R.createElement(n, { gap: 4 }, [...i].map(([e, t]) => /* @__PURE__ */ R.createElement(Y, {
		key: e,
		name: r(H[e]),
		value: r("{count} photos", { count: t })
	})), a > 0 && /* @__PURE__ */ R.createElement(Y, {
		name: r("Develop settings that couldn't be read"),
		value: r("{count} photos", { count: a })
	}))), s.length > 0 && /* @__PURE__ */ R.createElement(t, { title: /* @__PURE__ */ R.createElement(J, null, r("Left out of the whole catalogue")) }, /* @__PURE__ */ R.createElement(n, { gap: 4 }, s.map((e) => /* @__PURE__ */ R.createElement(Y, {
		key: e,
		name: r(U[e]),
		value: String(o[e])
	})))));
}
function st({ controller: e, state: t, preview: n }) {
	let { Stack: r, Row: i, Button: a, Callout: o } = z.ui, s = z.i18n.useT(), { kinds: c } = n.tally;
	return /* @__PURE__ */ R.createElement(r, { gap: 16 }, !n.folderOpen && /* @__PURE__ */ R.createElement(o, { tone: "warning" }, s("Open the folder your photos are in, then import. This window keeps the catalogue meanwhile.")), n.folderOpen && n.match.pairs.length === 0 && /* @__PURE__ */ R.createElement(o, { tone: "warning" }, s("None of the catalogue's photos are in the open folder. Open the folder they are in, or locate the one that moved.")), /* @__PURE__ */ R.createElement(rt, {
		controller: e,
		preview: n
	}), /* @__PURE__ */ R.createElement(at, {
		controller: e,
		state: t,
		preview: n
	}), /* @__PURE__ */ R.createElement(ot, { preview: n }), /* @__PURE__ */ R.createElement(i, { gap: 8 }, /* @__PURE__ */ R.createElement(a, {
		variant: "primary",
		disabled: !b.some((n) => t.picked[n] && c[n].fresh + (t.own === "replace" ? c[n].taken : 0) > 0 && (n !== "collections" || e.collectionsReady())),
		onClick: () => void e.run()
	}, s("Import")), /* @__PURE__ */ R.createElement(K, { report: n.report }), /* @__PURE__ */ R.createElement(q, { controller: e })));
}
function X({ controller: e, result: t }) {
	let { Stack: n, Row: r, Button: i, Callout: a } = z.ui, o = z.i18n.useT();
	return /* @__PURE__ */ R.createElement(n, { gap: 12 }, /* @__PURE__ */ R.createElement(a, {
		tone: t.stopped || t.refused.length > 0 ? "warning" : "success",
		role: "status"
	}, t.stopped ? o("Stopped. What had come across by then stays.") : o("The import is done.")), /* @__PURE__ */ R.createElement(n, { gap: 4 }, /* @__PURE__ */ R.createElement(Y, {
		name: o("Ratings, flags, colour labels and keywords"),
		value: o("{count} photos", { count: t.metadata })
	}), /* @__PURE__ */ R.createElement(Y, {
		name: o("Develop settings"),
		value: o("{count} photos", { count: t.developed })
	}), t.kept > 0 && /* @__PURE__ */ R.createElement(Y, {
		name: o("Edits kept as they were"),
		value: o("{count} photos", { count: t.kept })
	}), /* @__PURE__ */ R.createElement(Y, {
		name: o("Collections"),
		value: String(t.collections)
	}), t.refused.map(({ name: e, reason: t }) => /* @__PURE__ */ R.createElement(Y, {
		key: e,
		name: e,
		value: t
	}))), /* @__PURE__ */ R.createElement(r, { gap: 8 }, /* @__PURE__ */ R.createElement(i, { onClick: () => void e.back() }, o("Back to the catalogue"))));
}
function ct({ controller: e, state: t }) {
	let { phase: n } = t;
	switch (n.name) {
		case "start": return /* @__PURE__ */ R.createElement(ue, { controller: e });
		case "choose": return /* @__PURE__ */ R.createElement(de, {
			controller: e,
			catalogues: n.catalogues
		});
		case "working": return /* @__PURE__ */ R.createElement(et, {
			controller: e,
			phase: n
		});
		case "problem": return /* @__PURE__ */ R.createElement(tt, {
			controller: e,
			phase: n
		});
		case "failed": return /* @__PURE__ */ R.createElement(nt, {
			controller: e,
			phase: n
		});
		case "preview": return /* @__PURE__ */ R.createElement(st, {
			controller: e,
			state: t,
			preview: n.preview
		});
		case "done": return /* @__PURE__ */ R.createElement(X, {
			controller: e,
			result: n.result
		});
	}
}
// src/index.tsx
var Z = "catalogue-import", Q = `${Z}.window`, lt = 110, $ = null;
function ut(e, t = () => new Worker(e.assetUrl("dist/catalogue-worker.js"), { type: "module" })) {
	(function(e) {
		z = e, R = e.react;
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
							t && (r.delete(e.id), "answer" in e ? t.resolve(e.answer) : t.reject("problem" in e ? new u(e.problem) : Error(e.error)));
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
			picked: ee,
			own: "keep"
		})), { useCatalogStore: i, useProjectStore: o } = e.stores, c = null, d = null, f = /* @__PURE__ */ new Map(), p = /* @__PURE__ */ new Map(), m = null, h, g = (e) => r.setState({ phase: e }), _ = (e, t) => (n) => {
			t.aborted || g({
				name: "working",
				work: e,
				fraction: n
			});
		}, v = (t) => e.catalog.editedAt(t) !== void 0, y = () => e.commands.list().some((e) => e.name === F && e.extensionId === ie && e.subcommands.some((e) => e.name === "add"));
		async function b(e) {
			m?.abort();
			let t = new AbortController();
			m = t;
			try {
				let n = await e(t.signal);
				m === t && g(n);
			} catch (e) {
				if (m !== t) return;
				oe(e) ? g({ name: "start" }) : e instanceof u ? g({
					name: "problem",
					problem: e.problem,
					report: P(e.problem, "1.0.0")
				}) : (console.error("[catalogue-import]", e), g({
					name: "failed",
					message: se(e)
				}));
			} finally {
				m === t && (m = null);
			}
		}
		let x = ({ listed: t, photo: n }) => ({
			id: t.id,
			raw: e.library.isRawName(n.filename),
			orientation: t.orientation,
			rotation: n.rotation,
			aspect: n.width > 0 && n.height > 0 ? n.width / n.height : 0
		}), C = ({ id: e, rotation: t, aspect: n }) => `${e} ${t} ${n}`;
		async function w(e, t) {
			let r = e.map(x), i = r.filter((e) => !f.has(C(e)));
			for (let e = 0; e < i.length; e += L) {
				_("surveying", t)(e / i.length);
				let r = i.slice(e, e + L), a = await n.call("survey", { photos: r });
				t.throwIfAborted();
				let o = new Map(a.surveys.map((e) => [e.id, e]));
				for (let e of r) f.set(C(e), o.get(e.id) ?? {
					id: e.id,
					edited: !1,
					features: [],
					unreadable: !1
				});
				for (let [e, t] of a.unknown) p.set(e, (p.get(e) ?? 0) + t);
			}
			return new Map(r.map((e) => [e.id, f.get(C(e))]));
		}
		let T = () => e.settings.get(I, {});
		async function E(t, n) {
			let r = T(), a = new Map(t.roots.flatMap(({ id: e, path: t }) => r[t] === void 0 ? [] : [[e, r[t]]])), s = function() {
				let { root: t } = o.getState();
				return t ? e.project.pathOf(t) : null;
			}(), c = ne(t, s ?? "", s === null ? [] : i.getState().photos, a), u = function(e, t, n, r) {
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
					for (let [e, t] of Object.entries(S(n))) t !== "same" && a[e][t]++;
					let e = t.get(n.listed.id);
					if (e) {
						e.edited && a.develop[r(n.photo.id) ? "taken" : "fresh"]++, e.unreadable && s++;
						for (let t of e.features) o.set(t, (o.get(t) ?? 0) + 1);
					}
				}
				let c = new Map(e.map(({ listed: e, photo: t }) => [e.id, t])), u = n.map(({ name: e, photos: t }) => ({
					name: e,
					photos: t.flatMap((e) => c.get(e) ?? [])
				})).filter(({ photos: e }) => e.length > 0);
				return a.collections.fresh = new Set(u.flatMap(({ photos: e }) => e.map((e) => e.id))).size, {
					kinds: a,
					features: new Map(l.flatMap((e) => o.has(e) ? [[e, o.get(e)]] : [])),
					unreadableSettings: s,
					collections: u
				};
			}(c.pairs, await w(c.pairs, n), t.collections, v);
			return {
				name: "preview",
				preview: {
					folderOpen: s !== null,
					catalogue: t,
					match: c,
					tally: u,
					report: N({
						catalogue: t,
						match: c,
						tally: u,
						unknown: p,
						extensionVersion: "1.0.0"
					})
				}
			};
		}
		let D = async () => {
			let e = d;
			e && await b((t) => E(e, t));
		};
		async function O(t) {
			let i = c;
			i && await b(async (a) => {
				d = null, r.setState({ own: "keep" }), f = /* @__PURE__ */ new Map(), p = /* @__PURE__ */ new Map();
				let o = _("copying", a);
				o(0);
				let c = await s(i, t, e.files.readRange, {
					signal: a,
					onProgress: o
				});
				a.throwIfAborted(), _("reading", a)(0);
				let l = new URL(e.assetUrl("dist/sqlite3.wasm"), location.href).href, u = await n.call("open", {
					copy: c,
					wasm: l
				});
				return a.throwIfAborted(), d = u, E(u, a);
			});
		}
		let k = null, A = {
			photo: (e) => function() {
				let { photos: e } = i.getState();
				return k?.photos !== e && (k = {
					photos: e,
					byId: new Map(e.map((e) => [e.id, e]))
				}), k.byId;
			}().get(e),
			isEdited: v,
			defaults: () => e.develop.normalizeParams({}),
			beforeBatch: (t) => e.catalog.beforeBatch(e.i18n.t("import from a catalogue"), t),
			setFields: (t) => e.catalog.groupUndo(e.i18n.t("import from a catalogue"), () => i.getState().restorePhotoFields(t)),
			applyEdits: (t) => e.catalog.applyParamPatches(t, "Catalogue import"),
			async addToCollection(t, n) {
				let r = () => {};
				await e.commands.run(F, {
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
			edits: async (e) => new Map(await n.call("edits", { photos: e.map(x) }))
		}, j = i.subscribe((e, t) => {
			e.photos.length !== t.photos.length && r.getState().phase.name === "preview" && (clearTimeout(h), h = setTimeout(() => {
				r.getState().phase.name === "preview" && D();
			}, ae));
		});
		return {
			store: r,
			openCatalogue: O,
			collectionsReady: y,
			async chooseFolder() {
				let t = await e.project.pickDirectory("catalogue-import");
				if (!t) return;
				c = t;
				let n;
				await b(async () => {
					let e = await a(t);
					if (e.length === 0) throw new u({ code: "no-catalogue" });
					return e.length > 1 ? {
						name: "choose",
						catalogues: e
					} : ([n] = e, {
						name: "working",
						work: "copying",
						fraction: 0
					});
				}), n !== void 0 && await O(n);
			},
			pick: (e, t) => r.setState(({ picked: n }) => ({ picked: {
				...n,
				[e]: t
			} })),
			setOwn: (e) => r.setState({ own: e }),
			async locate(t) {
				let n = d?.roots.find(({ id: e }) => e === t);
				if (!n) return;
				let r = await e.project.pickDirectory("catalogue-import-root"), i = r && e.project.pathOf(r);
				i && (e.settings.set(I, {
					...T(),
					[n.path]: i
				}), await D());
			},
			async run() {
				let { phase: e, picked: t, own: n } = r.getState();
				if (e.name !== "preview") return;
				let { match: i, tally: a } = e.preview;
				await b(async (e) => {
					let o = _("importing", e);
					o(0);
					let s = {
						pairs: i.pairs,
						collections: a.collections,
						picked: {
							...t,
							collections: t.collections && y()
						},
						own: n
					}, c = await te(A, s, e, o);
					return r.setState({ own: "keep" }), {
						name: "done",
						result: c
					};
				});
			},
			cancel: () => m?.abort(),
			back: D,
			dispose() {
				j(), clearTimeout(h), m?.abort(), m = null, n.close();
			}
		};
	}(e, t), e.registerWindow({
		id: Q,
		title: "Import a catalogue",
		component: function(e) {
			return function() {
				let t = e.store();
				return /* @__PURE__ */ R.createElement("div", { style: {
					padding: 16,
					height: "100%",
					overflowY: "auto",
					color: z.ui.tokens.textPrimary
				} }, /* @__PURE__ */ R.createElement(ct, {
					controller: e,
					state: t
				}));
			};
		}($)
	}), e.registerSlot({
		id: `${Z}.button`,
		slot: "library-toolbar",
		order: lt,
		component: function() {
			let t = e.i18n.useT();
			return /* @__PURE__ */ R.createElement(e.ui.ToolbarButton, {
				title: t("Bring ratings, keywords, collections and edits across from a Lightroom catalogue (.lrcat)"),
				onClick: () => e.windows.toggle(Q)
			}, t("Import catalogue…"));
		}
	});
}
function dt() {
	$?.dispose(), $ = null;
}
export { Q as WINDOW_ID, ut as activate, dt as deactivate };

//# sourceMappingURL=index.js.map