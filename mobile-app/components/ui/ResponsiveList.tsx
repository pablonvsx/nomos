import React from "react";
import { FlatList, View, type FlatListProps } from "react-native";

import { gridCellStyle, gridWidthStyle, listColumns, type Columns } from "@/core/ui/grid";
import { useColumns } from "@/hooks/use-window-class";

export type ResponsiveListProps<T> = Omit<
  FlatListProps<T>,
  "numColumns" | "columnWrapperStyle" | "renderItem"
> & {
  renderItem: (info: { item: T; index: number }) => React.ReactElement | null;
  /** Overrides the columns of the window. */
  columns?: Columns;
};

/** A list that takes two columns in wide windows. */
export function ResponsiveList<T>({
  columns,
  renderItem,
  contentContainerStyle,
  ...props
}: ResponsiveListProps<T>) {
  const windowColumns = useColumns();
  const count = columns ?? windowColumns;
  const { key, ...columnProps } = listColumns(count);

  return (
    <FlatList
      {...props}
      {...columnProps}
      key={key}
      contentContainerStyle={[contentContainerStyle, count === 2 && gridWidthStyle]}
      renderItem={(info) =>
        count === 2 ? <View style={gridCellStyle}>{renderItem(info)}</View> : renderItem(info)
      }
    />
  );
}
