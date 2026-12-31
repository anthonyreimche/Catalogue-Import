import type { Controller, ImportState, Phase, Preview } from "../import/controller";
import { KINDS_FROM, type Kind, type Offer } from "../import/plan";
import type { ImportResult } from "../import/apply";
import type { Catalogue, LeftOut } from "../catalogue/types";
import { React, api } from "../rt";
import { DEVELOP_TIPS, FEATURE_WORDS, KIND_TIPS, KIND_WORDS, LEFT_OUT_WORDS, PROBLEM_WORDS, WORK_WORDS } from "./words";

const FOLDERS_MAX_HEIGHT = 180;
const COLLECTIONS_CATEGORY = "library";

type PhaseOf<N extends Phase["name"]> = Extract<Phase, { name: N }>;

function CopyReport({ report }: { report: string }) {
  const { Button, notify } = api.ui;
  const t = api.i18n.useT();
  const copy = () =>
    navigator.clipboard.writeText(report).then(
      () => notify({ message: t("Report copied"), tone: "success" }),
      () => notify({ message: t("The report couldn't be copied. Click in the window and try again."), tone: "error" }),
    );
  return (
    <Button
      title={t("Copies the format's version and the counts as text, to paste into an issue on this extension's page. It holds no paths, photo names, keywords or collection names.")}
      onClick={() => void copy()}
    >
      {t("Copy report")}
    </Button>
  );
}

function StartOver({ controller, primary = false }: { controller: Controller; primary?: boolean }) {
  const { Button } = api.ui;
  const t = api.i18n.useT();
  return (
    <Button variant={primary ? "primary" : "secondary"} onClick={controller.startOver}>
      {t("Start over")}
    </Button>
  );
}

function Start({ controller }: { controller: Controller }) {
  const { Stack, Row, Text, Section, Button } = api.ui;
  const t = api.i18n.useT();
  return (
    <Stack gap={16}>
      <Section title={<Heading>{t("From a catalogue")}</Heading>}>
        <Stack gap={12}>
          <Text>{t("Choose the folder that holds your Lightroom catalogue (.lrcat). It is copied first, and never written to.")}</Text>
          <Row>
            <Button variant="primary" onClick={() => void controller.chooseFolder()}>
              {t("Choose folder…")}
            </Button>
          </Row>
        </Stack>
      </Section>
      <Section title={<Heading>{t("From sidecars")}</Heading>}>
        <Stack gap={12}>
          <Text>{t("Read the files another program left beside the open folder's photos. They are never written to.")}</Text>
          <Row gap={8}>
            <Button onClick={() => void controller.openSidecars("captureOne")}>{t("Capture One settings (.cos)")}</Button>
            <Button onClick={() => void controller.openSidecars("darktable")}>{t("darktable sidecars (.xmp)")}</Button>
          </Row>
        </Stack>
      </Section>
    </Stack>
  );
}

function ChooseCatalogue({ controller, catalogues }: { controller: Controller; catalogues: string[] }) {
  const { Stack, Row, Text, Select, Button } = api.ui;
  const t = api.i18n.useT();
  const [name, setName] = React.useState(catalogues[0]);
  return (
    <Stack gap={12}>
      <Text>{t("That folder holds several catalogues.")}</Text>
      <Select ariaLabel={t("Catalogue")} value={name} onChange={setName} options={catalogues.map((value) => ({ value, label: value }))} />
      <Row gap={8}>
        <Button variant="primary" onClick={() => void controller.openCatalogue(name)}>
          {t("Open")}
        </Button>
        <StartOver controller={controller} />
      </Row>
    </Stack>
  );
}

function Working({ controller, phase }: { controller: Controller; phase: PhaseOf<"working"> }) {
  const { Stack, Row, Text, ProgressBar, Button } = api.ui;
  const t = api.i18n.useT();
  const words = t(WORK_WORDS[phase.work]);
  return (
    <Stack gap={12}>
      <Text role="status">{words}</Text>
      <ProgressBar value={phase.fraction} label={words} />
      <Row>
        <Button onClick={controller.cancel}>{t("Cancel")}</Button>
      </Row>
    </Stack>
  );
}

function Problem({ controller, phase }: { controller: Controller; phase: PhaseOf<"problem"> }) {
  const { Stack, Row, Callout } = api.ui;
  const t = api.i18n.useT();
  const { code, version, missing } = phase.problem;
  return (
    <Stack gap={12}>
      <Callout tone="error" role="alert">
        {t(PROBLEM_WORDS[code], { version: version || "?" })}
        {missing && <div>{t("Missing: {names}", { names: missing.join(", ") })}</div>}
      </Callout>
      <Row gap={8}>
        <StartOver controller={controller} primary />
        <CopyReport report={phase.report} />
      </Row>
    </Stack>
  );
}

function Failed({ controller, phase }: { controller: Controller; phase: PhaseOf<"failed"> }) {
  const { Stack, Row, Callout } = api.ui;
  const t = api.i18n.useT();
  return (
    <Stack gap={12}>
      <Callout tone="error" role="alert">{t("It stopped: {reason}", { reason: phase.message })}</Callout>
      <Row>
        <StartOver controller={controller} primary />
      </Row>
    </Stack>
  );
}

function Heading({ children }: { children: string }) {
  return (
    <span role="heading" aria-level={3}>
      {children}
    </span>
  );
}

/** A name at the start of the line and a count at its end. */
function Counted({ name, value }: { name: string; value: string }) {
  const { Row, Text } = api.ui;
  return (
    <Row justify="space-between" gap={12}>
      <Text tone="secondary">{name}</Text>
      <Text tone="muted">{value}</Text>
    </Row>
  );
}

function CatalogueFolders({ controller, preview }: { controller: Controller; preview: Preview }) {
  const { Section, Stack, Row, Text, Button } = api.ui;
  const t = api.i18n.useT();
  const roots = [...preview.match.roots].sort((a, b) => b.inFolder - a.inFolder);
  return (
    <Section title={<Heading>{t("Folders in the catalogue")}</Heading>}>
      <div style={{ maxHeight: FOLDERS_MAX_HEIGHT, overflowY: "auto" }}>
        <Stack gap={6}>
          {roots.map((root) => (
            <Row key={root.id} justify="space-between" gap={12}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <Text truncate title={root.path}>{root.path}</Text>
              </div>
              <Text tone="muted">{t("{found} of {count} photos found here", { found: root.found, count: root.photos })}</Text>
              <Button
                size="sm"
                title={t("If this folder has moved or its drive has another letter, choose where it is now.")}
                aria-label={t("Locate {folder}", { folder: root.path })}
                onClick={() => void controller.locate(root.id)}
              >
                {t("Locate…")}
              </Button>
            </Row>
          ))}
        </Stack>
      </div>
    </Section>
  );
}

function KindRow({ controller, source, kind, offer, on }: { controller: Controller; source: Catalogue["source"]; kind: Kind; offer: Offer; on: boolean }) {
  const { Row, Text, Checkbox } = api.ui;
  const t = api.i18n.useT();
  const needsCollections = kind === "collections" && offer.fresh > 0 && !controller.collectionsReady();
  const nothing = offer.fresh + offer.taken === 0;
  const tip = kind === "develop" ? DEVELOP_TIPS[source] : KIND_TIPS[kind];
  const counts = [
    t("{count} photos", { count: offer.fresh }),
    ...(offer.taken > 0 ? [kind === "develop" ? t("{count} already edited here", { count: offer.taken }) : t("{count} already set here", { count: offer.taken })] : []),
  ];
  return (
    <Row justify="space-between" gap={12}>
      <Checkbox
        checked={on && !nothing && !needsCollections}
        disabled={nothing || needsCollections}
        onChange={(checked) => controller.pick(kind, checked)}
        label={t(KIND_WORDS[kind])}
        title={tip && t(tip)}
      />
      <Text tone="muted">{needsCollections ? t("Needs the Collections extension, 1.2.0 or newer") : counts.join(" · ")}</Text>
    </Row>
  );
}

function WhatComes({ controller, state, preview }: { controller: Controller; state: ImportState; preview: Preview }) {
  const { Section, Stack, Row, Button, Field, SegmentedControl } = api.ui;
  const t = api.i18n.useT();
  const { kinds } = preview.tally;
  const { source } = preview.catalogue;
  const shown = KINDS_FROM[source];
  const anyTaken = shown.some((kind) => state.picked[kind] && kinds[kind].taken > 0);
  const needsCollections = kinds.collections.fresh > 0 && !controller.collectionsReady();
  return (
    <Section title={<Heading>{t("What comes across")}</Heading>}>
      <Stack gap={8}>
        {shown.map((kind) => (
          <KindRow key={kind} controller={controller} source={source} kind={kind} offer={kinds[kind]} on={state.picked[kind]} />
        ))}
        {needsCollections && (
          <Row justify="flex-end">
            <Button size="sm" onClick={() => api.extensions.openStore(COLLECTIONS_CATEGORY)}>
              {t("Extensions…")}
            </Button>
          </Row>
        )}
        {anyTaken && (
          <Field label={t("Photos already edited or set in Safelight")}>
            <SegmentedControl
              value={state.own}
              onChange={(value) => controller.setOwn(value === "replace" ? "replace" : "keep")}
              options={[
                { value: "keep", label: t("Keep as they are"), title: t("A rating, flag, colour label or edit you made in Safelight stays, and the one from the import is left out.") },
                { value: "replace", label: t("Replace"), title: t("The rating, flag, colour label or edit from the import takes the place of yours. Masks, spots and other extensions' effects stay. Each edit is one step in the photo's history, so it can be undone.") },
              ]}
            />
          </Field>
        )}
      </Stack>
    </Section>
  );
}

function WhatStays({ preview }: { preview: Preview }) {
  const { Section, Stack } = api.ui;
  const t = api.i18n.useT();
  const { features, unreadableSettings } = preview.tally;
  const { leftOut } = preview.catalogue;
  const missing = (Object.keys(LEFT_OUT_WORDS) as (keyof LeftOut)[]).filter((key) => leftOut[key]);
  return (
    <>
      {(features.size > 0 || unreadableSettings > 0) && (
        <Section title={<Heading>{t("Can't come across from these photos")}</Heading>}>
          <Stack gap={4}>
            {[...features].map(([feature, count]) => (
              <Counted key={feature} name={t(FEATURE_WORDS[feature])} value={t("{count} photos", { count })} />
            ))}
            {unreadableSettings > 0 && <Counted name={t("Develop settings that couldn't be read")} value={t("{count} photos", { count: unreadableSettings })} />}
          </Stack>
        </Section>
      )}
      {missing.length > 0 && (
        <Section title={<Heading>{t("Left out altogether")}</Heading>}>
          <Stack gap={4}>
            {missing.map((key) => (
              <Counted key={key} name={t(LEFT_OUT_WORDS[key])} value={String(leftOut[key])} />
            ))}
          </Stack>
        </Section>
      )}
    </>
  );
}

function PreviewView({ controller, state, preview }: { controller: Controller; state: ImportState; preview: Preview }) {
  const { Stack, Row, Text, Button, Callout } = api.ui;
  const t = api.i18n.useT();
  const { kinds } = preview.tally;
  const { source, photos } = preview.catalogue;
  const comes = (kind: Kind) =>
    state.picked[kind] && kinds[kind].fresh + (state.own === "replace" ? kinds[kind].taken : 0) > 0 && (kind !== "collections" || controller.collectionsReady());
  return (
    <Stack gap={16}>
      {source !== "catalogue" && <Text>{t("{count} photos here have a sidecar", { count: photos.length })}</Text>}
      {!preview.folderOpen && <Callout tone="warning">{t("Open the folder your photos are in, then import. This window keeps the catalogue meanwhile.")}</Callout>}
      {source === "catalogue" && preview.folderOpen && preview.match.pairs.length === 0 && (
        <Callout tone="warning">{t("None of the catalogue's photos are in the open folder. Open the folder they are in, or locate the one that moved.")}</Callout>
      )}
      {source === "catalogue" && <CatalogueFolders controller={controller} preview={preview} />}
      <WhatComes controller={controller} state={state} preview={preview} />
      <WhatStays preview={preview} />
      <Row gap={8}>
        <Button variant="primary" disabled={!KINDS_FROM[source].some(comes)} onClick={() => void controller.run()}>
          {t("Import")}
        </Button>
        <CopyReport report={preview.report} />
        <StartOver controller={controller} />
      </Row>
    </Stack>
  );
}

function Done({ controller, result }: { controller: Controller; result: ImportResult }) {
  const { Stack, Row, Button, Callout } = api.ui;
  const t = api.i18n.useT();
  return (
    <Stack gap={12}>
      <Callout tone={result.stopped || result.refused.length > 0 ? "warning" : "success"} role="status">
        {result.stopped ? t("Stopped. What had come across by then stays.") : t("The import is done.")}
      </Callout>
      <Stack gap={4}>
        <Counted name={t("Ratings, flags, colour labels and keywords")} value={t("{count} photos", { count: result.metadata })} />
        <Counted name={t("Develop settings")} value={t("{count} photos", { count: result.developed })} />
        {result.kept > 0 && <Counted name={t("Edits kept as they were")} value={t("{count} photos", { count: result.kept })} />}
        {result.collections > 0 && <Counted name={t("Collections")} value={String(result.collections)} />}
        {result.refused.map(({ name, reason }) => (
          <Counted key={name} name={name} value={reason} />
        ))}
      </Stack>
      <Row gap={8}>
        <Button onClick={() => void controller.back()}>{t("Back to the preview")}</Button>
      </Row>
    </Stack>
  );
}

function PhaseView({ controller, state }: { controller: Controller; state: ImportState }) {
  const { phase } = state;
  switch (phase.name) {
    case "start":
      return <Start controller={controller} />;
    case "choose":
      return <ChooseCatalogue controller={controller} catalogues={phase.catalogues} />;
    case "working":
      return <Working controller={controller} phase={phase} />;
    case "problem":
      return <Problem controller={controller} phase={phase} />;
    case "failed":
      return <Failed controller={controller} phase={phase} />;
    case "preview":
      return <PreviewView controller={controller} state={state} preview={phase.preview} />;
    case "done":
      return <Done controller={controller} result={phase.result} />;
  }
}

export function makeImportWindow(controller: Controller) {
  return function ImportWindow() {
    const state = controller.store();
    return (
      <div style={{ padding: 16, height: "100%", overflowY: "auto", color: api.ui.tokens.textPrimary }}>
        <PhaseView controller={controller} state={state} />
      </div>
    );
  };
}
