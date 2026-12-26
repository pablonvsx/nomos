import React from "react";
import { StyleSheet, View } from "react-native";

import { CollapsibleSection } from "@/components/ui/CollapsibleSection";
import { spacing } from "@/constants/tokens";
import { gridCellStyle, gridFlowStyle, type Columns } from "@/core/ui/grid";
import {
  TaxonomyFamilyGroup,
  TaxonomyGenusGroup,
  familyGenusKey,
} from "@/core/species-catalog/group-by-taxonomy";

interface FamilyGenusCollapsibleTreeProps<T> {
  groups: TaxonomyFamilyGroup<T>[];
  expandedFamilies: Set<string>;
  expandedGenera: Set<string>;
  onToggleFamily: (family: string) => void;
  onToggleGenus: (genusFamilyKey: string) => void;
  keyOf: (item: T) => string | number;
  renderItem: (item: T) => React.ReactNode;
  familyMeta: (group: TaxonomyFamilyGroup<T>) => string;
  genusMeta: (group: TaxonomyGenusGroup<T>) => string;
  /** Columns of the species of each genus. */
  columns?: Columns;
}

export default function FamilyGenusCollapsibleTree<T>({
  groups,
  expandedFamilies,
  expandedGenera,
  onToggleFamily,
  onToggleGenus,
  keyOf,
  renderItem,
  familyMeta,
  genusMeta,
  columns = 1,
}: FamilyGenusCollapsibleTreeProps<T>) {
  return (
    <View>
      {groups.map((familyGroup) => (
        <CollapsibleSection
          key={familyGroup.family}
          title={familyGroup.family}
          description={familyMeta(familyGroup)}
          expanded={expandedFamilies.has(familyGroup.family)}
          onToggle={() => onToggleFamily(familyGroup.family)}
        >
          <View style={styles.indent}>
            {familyGroup.genera.map((genusGroup) => {
              const key = familyGenusKey(familyGroup.family, genusGroup.genus);
              return (
                <CollapsibleSection
                  key={key}
                  title={genusGroup.genus}
                  description={genusMeta(genusGroup)}
                  expanded={expandedGenera.has(key)}
                  onToggle={() => onToggleGenus(key)}
                >
                  <View style={[styles.indent, styles.items, columns === 2 && gridFlowStyle]}>
                    {genusGroup.items.map((item) => (
                      <View key={keyOf(item)} style={columns === 2 ? gridCellStyle : undefined}>
                        {renderItem(item)}
                      </View>
                    ))}
                  </View>
                </CollapsibleSection>
              );
            })}
          </View>
        </CollapsibleSection>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  indent: {
    paddingLeft: spacing.three,
  },
  items: {
    gap: spacing.two,
    paddingBottom: spacing.two,
  },
});
