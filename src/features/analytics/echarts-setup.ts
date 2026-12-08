import { LineChart } from "echarts/charts";
import { AxisPointerComponent, DataZoomComponent, GridComponent, MarkAreaComponent, TitleComponent, ToolboxComponent, TooltipComponent } from "echarts/components";
import * as echarts from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";

echarts.use([
  LineChart,
  GridComponent,
  TooltipComponent,
  AxisPointerComponent,
  DataZoomComponent,
  ToolboxComponent,
  TitleComponent,
  MarkAreaComponent,
  CanvasRenderer,
]);

export { echarts };
export type { ECharts } from "echarts/core";
