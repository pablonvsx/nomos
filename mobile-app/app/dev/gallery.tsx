// Component gallery, for development only: every base component of
// components/ui in its states, in both themes.

import { Redirect, Stack } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";

import { BackupGallery } from "@/components/dev/BackupGallery";
import { PointDuplicatesModal } from "@/components/project-sharing/PointDuplicatesModal";
import { RejectPointDialog } from "@/components/project-sharing/RejectPointDialog";
import { AppText } from "@/components/ui/AppText";
import { Button, type ButtonVariant } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip, ChipGroup, MultiChipGroup, RemovableChip } from "@/components/ui/Chip";
import { CollapsibleSection } from "@/components/ui/CollapsibleSection";
import { EmptyState } from "@/components/ui/EmptyState";
import { IconBlock, IconBlocks } from "@/components/ui/IconBlock";
import { ListRow } from "@/components/ui/ListRow";
import { ModalFooter } from "@/components/ui/ModalFooter";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Screen } from "@/components/ui/Screen";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { SelectField } from "@/components/ui/SelectField";
import { StatRow } from "@/components/ui/StatRow";
import { TextField } from "@/components/ui/TextField";
import { spacing, typography } from "@/constants/tokens";
import { useI18n } from "@/contexts/i18n-context";
import { useTheme } from "@/contexts/theme-context";
import type { PendingDuplicate } from "@/core/project-sharing/import-points";
import { toggleValue } from "@/core/ui/selection";
import { getTranslations } from "@/utils/i18n";

const BUTTON_VARIANTS: ButtonVariant[] = ["primary", "secondary", "link", "destructive"];
const TEXT_VARIANTS = Object.keys(typography) as (keyof typeof typography)[];
/** Languages with the longest labels, shown whatever the app language is. */
const LONG_LANGUAGES = ["pt", "fr"];

type Sheet = "form" | "confirm" | "destructive" | "longTitle";

/** Made-up points: only the number and the identifier are shown. */
const FAKE_DUPLICATES = [1, 2].map(
  (number) =>
    ({
      incoming: { point_uuid: `gallery-${number}`, point_number: number },
    }) as PendingDuplicate,
);

/** Stands in for the write to the database. */
const resolveNothing = () => new Promise<void>((resolve) => setTimeout(resolve, 1500));

export default function GalleryRoute() {
  if (!__DEV__) return <Redirect href="/" />;
  return <Gallery />;
}

function Gallery() {
  const { t } = useI18n();
  const { colorScheme, setThemeMode } = useTheme();

  const [single, setSingle] = useState<string | null>("a");
  const [optional, setOptional] = useState<string | null>(null);
  const [multiple, setMultiple] = useState<string[]>(["a"]);
  const [chipOn, setChipOn] = useState(true);
  const [segment, setSegment] = useState<"dark" | "light" | "auto">("dark");
  const [open, setOpen] = useState(false);
  const [texts, setTexts] = useState<Record<string, string>>({ filled: t("gallery.filledValue") });
  const [selected, setSelected] = useState<string | null>(null);
  const [optionalSelected, setOptionalSelected] = useState<string | null>("b");
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [busy, setBusy] = useState(false);
  const [duplicates, setDuplicates] = useState<PendingDuplicate[]>([]);
  const [rejectOpen, setRejectOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const options = [
    { value: "a", label: t("gallery.optionA") },
    { value: "b", label: t("gallery.optionB") },
    { value: "c", label: t("gallery.optionC") },
  ];
  const selectOptions = [...options, { value: "long", label: t("gallery.longOption") }];

  const field = (key: string) => ({
    value: texts[key] ?? "",
    onChangeText: (text: string) => setTexts((current) => ({ ...current, [key]: text })),
  });

  const noop = () => {};
  const closeSheet = () => setSheet(null);
  /** Shows the busy state for a moment before closing. */
  const confirmSlowly = () => {
    setBusy(true);
    timer.current = setTimeout(() => {
      setBusy(false);
      setSheet(null);
    }, 2000);
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: t("gallery.title"), headerBackTitle: "" }} />

      <Card title={t("gallery.theme")}>
        <ChipGroup
          options={[
            { value: "light", label: t("gallery.light") },
            { value: "dark", label: t("gallery.dark") },
          ]}
          value={colorScheme}
          onChange={setThemeMode}
        />
      </Card>

      <Card title="AppText">
        {TEXT_VARIANTS.map((variant) => (
          <AppText key={variant} variant={variant}>
            {variant}
          </AppText>
        ))}
        <AppText color="textSecondary">textSecondary</AppText>
      </Card>

      <Card title="Button">
        {BUTTON_VARIANTS.map((variant) => (
          <View key={variant} style={styles.group}>
            <AppText variant="small" color="textSecondary">
              {variant}
            </AppText>
            <Button variant={variant} label={t("gallery.save")} onPress={noop} />
            <Button variant={variant} label={t("gallery.withIcon")} icon="content-save" onPress={noop} />
            <Button
              variant={variant}
              label={t("gallery.busy")}
              busy
              busyLabel={t("gallery.busyLabel")}
              onPress={noop}
            />
            <Button variant={variant} label={t("gallery.disabled")} disabled onPress={noop} />
          </View>
        ))}
      </Card>

      <Card title={t("gallery.cardTitle")}>
        <AppText>{t("gallery.cardBody")}</AppText>
      </Card>
      <Card>
        <AppText>{t("gallery.cardBody")}</AppText>
      </Card>
      <Card title={t("gallery.cardTitle")} onPress={noop}>
        <AppText>{t("gallery.cardBody")}</AppText>
      </Card>
      {options.map((option) => (
        <Card
          key={option.value}
          selected={single === option.value}
          onPress={() => setSingle(option.value)}
        >
          <AppText>{option.label}</AppText>
        </Card>
      ))}

      <Card title="Chip">
        <View style={styles.row}>
          <Chip label={t("gallery.chipOff")} selected={false} onPress={noop} />
          <Chip label={t("gallery.chipOn")} selected={chipOn} onPress={() => setChipOn(!chipOn)} />
        </View>
        <AppText variant="small">{t("gallery.required")}</AppText>
        <ChipGroup options={options} value={single} onChange={setSingle} />
        <AppText variant="small">{t("gallery.optional")}</AppText>
        <ChipGroup options={options} value={optional} onChange={setOptional} optional />
        <AppText variant="small">{t("gallery.multiple")}</AppText>
        <MultiChipGroup options={options} values={multiple} onChange={setMultiple} />
        <Chip label={t("gallery.disabled")} selected={false} disabled onPress={noop} />
        <RemovableChip
          label={t("gallery.longOption")}
          onRemove={noop}
          removeLabel={`${t("common.remove")}: ${t("gallery.longOption")}`}
        />
      </Card>

      <Card title="SegmentedControl">
        <SegmentedControl
          accessibilityLabel={t("settings.theme")}
          options={[
            { value: "dark", label: t("settings.themeDark"), icon: "moon-waning-crescent" },
            { value: "light", label: t("settings.themeLight"), icon: "white-balance-sunny" },
            { value: "auto", label: t("settings.themeSystem"), icon: "cellphone" },
          ]}
          value={segment}
          onChange={setSegment}
        />
      </Card>

      <Card title="TextField">
        <TextField label={t("gallery.empty")} placeholder={t("gallery.placeholder")} {...field("empty")} />
        <TextField label={t("gallery.filled")} {...field("filled")} />
        <TextField
          label={t("gallery.hint")}
          hint={t("gallery.hintValue")}
          keyboardType="decimal-pad"
          {...field("hint")}
        />
        <TextField label={t("gallery.unit")} unit="m²" keyboardType="decimal-pad" {...field("unit")} />
        <TextField label={t("gallery.error")} error={t("gallery.errorMessage")} {...field("error")} />
        <TextField label={t("gallery.notes")} multiline {...field("notes")} />
        <TextField
          controlled
          label={t("insertLocation.latitude")}
          keyboardType="decimal-pad"
          {...field("coordinate")}
          action={{
            icon: texts.coordinate?.startsWith("-") ? "plus" : "minus",
            accessibilityLabel: t("insertLocation.toggleSign", { field: t("insertLocation.latitude") }),
            onPress: () => {
              const value = texts.coordinate ?? "";
              field("coordinate").onChangeText(value.startsWith("-") ? value.slice(1) : `-${value}`);
            },
          }}
        />
      </Card>

      <Card title="SelectField">
        <SelectField
          label={t("gallery.empty")}
          placeholder={t("gallery.selectPlaceholder")}
          options={selectOptions}
          value={selected}
          onChange={setSelected}
        />
        <SelectField
          label={t("gallery.optional")}
          placeholder={t("gallery.selectPlaceholder")}
          hint={t("gallery.hintValue")}
          unit="m²"
          options={selectOptions}
          value={optionalSelected}
          onChange={setOptionalSelected}
          optional
        />
        <SelectField
          label={t("gallery.error")}
          placeholder={t("gallery.selectPlaceholder")}
          error={t("gallery.errorMessage")}
          options={selectOptions}
          value={null}
          onChange={noop}
        />
        <SelectField
          label={t("gallery.notes")}
          multiline
          options={selectOptions}
          value="long"
          onChange={noop}
        />
      </Card>

      <Card title="ModalSheet">
        <Button variant="secondary" label={t("gallery.formSheet")} onPress={() => setSheet("form")} />
        <Button variant="secondary" label={t("gallery.confirmSheet")} onPress={() => setSheet("confirm")} />
        <Button
          variant="secondary"
          label={t("gallery.destructiveSheet")}
          onPress={() => setSheet("destructive")}
        />
        <Button variant="secondary" label={t("gallery.longSection")} onPress={() => setSheet("longTitle")} />
      </Card>

      <Card
        title={t("gallery.cardTitle")}
        info={{ accessibilityLabel: t("common.info"), onPress: noop }}
      >
        <AppText>{t("gallery.cardBody")}</AppText>
      </Card>

      <Card title="CollapsibleSection">
        <CollapsibleSection
          title={t("gallery.longOption")}
          expanded={open}
          onToggle={() => setOpen((value) => !value)}
          badge="2"
          info={{ accessibilityLabel: t("common.info"), onPress: noop }}
        >
          <AppText>{t("gallery.cardBody")}</AppText>
        </CollapsibleSection>
      </Card>

      <Card title="IconBlock">
        <IconBlocks>
          <IconBlock icon="map-outline" title={t("gallery.optionA")} state={t("gallery.chipOff")} endIcon="plus" onPress={noop} />
          <IconBlock
            icon="routes"
            title={t("gallery.optionB")}
            state={t("gallery.chipOn")}
            highlighted
            action={{ icon: "delete", color: "danger", accessibilityLabel: t("gallery.deleteLabel"), onPress: noop }}
          />
        </IconBlocks>
        <IconBlocks accessibilityLabel={t("gallery.required")}>
          <IconBlock
            icon="leaf"
            title={t("gallery.optionA")}
            state={t("gallery.longValue")}
            stateOneLine
            checked={single === "a"}
            onPress={() => setSingle("a")}
          />
          <IconBlock icon="tune" title={t("gallery.optionB")} state={t("gallery.disabled")} checked={false} disabled onPress={noop} />
        </IconBlocks>
      </Card>

      <Card title="ListRow">
        {(["radio", "checkbox"] as const).map((indicator) =>
          options.slice(0, 2).map((option) => (
            <ListRow
              key={`${indicator}-${option.value}`}
              indicator={indicator}
              title={option.label}
              checked={indicator === "radio" ? single === option.value : multiple.includes(option.value)}
              onPress={() =>
                indicator === "radio"
                  ? setSingle(option.value)
                  : setMultiple(toggleValue(multiple, option.value))
              }
            />
          )),
        )}
        <ListRow title={t("gallery.optionA")} />
        <ListRow icon="information" title={t("gallery.optionB")} description={t("gallery.cardBody")} />
        <ListRow
          icon="translate"
          title={t("gallery.optionC")}
          description={t("gallery.cardBody")}
          right={
            <AppText variant="small" color="textSecondary">
              {t("gallery.statValue")}
            </AppText>
          }
          onPress={noop}
        />
        {options.map((option) => (
          <ListRow
            key={option.value}
            title={option.label}
            checked={single === option.value}
            onPress={() => setSingle(option.value)}
          />
        ))}
        <ListRow icon="google" title={t("gallery.disabled")} description={t("common.unavailableInExpoGo")} disabled />
      </Card>

      <Card title="StatRow">
        <StatRow label={t("gallery.statLabel")} value={t("gallery.statValue")} />
        <StatRow
          label={t("gallery.statLabel")}
          value={t("gallery.statValue")}
          detail={t("gallery.statDetail")}
        />
      </Card>

      <Card title="ProgressBar">
        {[0, 0.4, 1].map((fraction) => (
          <ProgressBar key={fraction} fraction={fraction} />
        ))}
      </Card>

      <Card title="EmptyState">
        <EmptyState message={t("gallery.emptyMessage")} />
        <EmptyState title={t("gallery.cardTitle")} message={t("gallery.emptyMessage")} />
      </Card>

      <Card title={t("gallery.dialogs")}>
        <Button
          variant="secondary"
          label={t("gallery.openDuplicates")}
          onPress={() => setDuplicates(FAKE_DUPLICATES)}
        />
        <Button variant="secondary" label={t("gallery.openReject")} onPress={() => setRejectOpen(true)} />
      </Card>

      <BackupGallery />

      {LONG_LANGUAGES.map((language) => {
        const text = getTranslations(language).gallery;
        return (
          <Card key={language} title={`${text.longSection} (${language})`}>
            <Button label={text.longLabel} icon="content-save" onPress={noop} />
            <View style={styles.row}>
              <Button variant="secondary" label={text.longLabel} onPress={noop} style={styles.half} />
              <Button label={text.longValue} onPress={noop} style={styles.half} />
            </View>
            <ChipGroup
              options={[
                { value: "label", label: text.longLabel },
                { value: "value", label: text.longValue },
              ]}
              value="value"
              onChange={noop}
            />
            <TextField label={text.longLabel} hint={text.longValue} unit="m²" {...field(language)} />
            <SelectField
              label={text.longLabel}
              options={[{ value: "long", label: text.longValue }]}
              value="long"
              onChange={noop}
            />
            <ListRow
              icon="information"
              title={text.longLabel}
              description={text.longValue}
              right={
                <AppText variant="small" color="textSecondary">
                  {t("gallery.statValue")}
                </AppText>
              }
              onPress={noop}
            />
            <StatRow label={text.longLabel} value={text.longValue} detail={text.longLabel} />
            <EmptyState message={text.longLabel} />
          </Card>
        );
      })}

      {/* Sheets stay mounted while closed, so that they fade out. */}
      <ModalSheet
        visible={sheet === "form"}
        title={t("gallery.formSheet")}
        onDismiss={closeSheet}
        dismissable={!busy}
        close={{ onPress: closeSheet, disabled: busy }}
        footer={
          <ModalFooter
            variant="form"
            confirm={{
              label: t("gallery.save"),
              busy,
              busyLabel: t("gallery.saving"),
              onPress: confirmSlowly,
            }}
            secondary={{ label: t("gallery.secondary"), onPress: closeSheet }}
          />
        }
      >
        <TextField label={t("gallery.empty")} {...field("sheetName")} />
        <TextField label={t("gallery.unit")} unit="m²" keyboardType="decimal-pad" {...field("sheetUnit")} />
        <TextField label={t("gallery.filled")} {...field("sheetFilled")} />
        <TextField label={t("gallery.hint")} hint={t("gallery.hintValue")} {...field("sheetHint")} />
        <TextField label={t("gallery.notes")} multiline {...field("sheetNotes")} />
      </ModalSheet>

      <ModalSheet
        visible={sheet === "confirm"}
        title={t("gallery.confirmTitle")}
        onDismiss={closeSheet}
        dismissable={!busy}
        footer={
          <ModalFooter
            variant="confirm"
            confirm={{
              label: t("common.confirm"),
              busy,
              busyLabel: t("gallery.saving"),
              onPress: confirmSlowly,
            }}
            cancel={{ label: t("common.cancel"), onPress: closeSheet }}
          />
        }
      >
        <AppText color="textSecondary">{t("gallery.confirmMessage")}</AppText>
      </ModalSheet>

      <ModalSheet
        visible={sheet === "destructive"}
        title={t("gallery.deleteTitle")}
        onDismiss={closeSheet}
        footer={
          <ModalFooter
            variant="confirm"
            confirm={{ label: t("gallery.deleteLabel"), destructive: true, onPress: closeSheet }}
            cancel={{ label: t("common.cancel"), onPress: closeSheet }}
          />
        }
      >
        <AppText color="textSecondary">{t("gallery.deleteMessage")}</AppText>
      </ModalSheet>

      <ModalSheet
        visible={sheet === "longTitle"}
        title={`${t("gallery.longLabel")} ${t("gallery.longValue")}`}
        onDismiss={closeSheet}
        close={{ onPress: closeSheet }}
      >
        <AppText color="textSecondary">{t("gallery.cardBody")}</AppText>
      </ModalSheet>

      <PointDuplicatesModal
        visible={duplicates.length > 0}
        duplicates={duplicates}
        onDismiss={() => setDuplicates([])}
        onResolved={(pointId) =>
          setDuplicates((current) => current.filter((item) => item.incoming.point_uuid !== pointId))
        }
        resolveDuplicate={resolveNothing}
      />
      <RejectPointDialog
        visible={rejectOpen}
        busy={busy}
        onCancel={() => setRejectOpen(false)}
        onConfirm={() => {
          setBusy(true);
          timer.current = setTimeout(() => {
            setBusy(false);
            setRejectOpen(false);
          }, 2000);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: spacing.two,
  },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.two,
  },
  half: {
    flex: 1,
  },
});
