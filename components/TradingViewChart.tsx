import React, { useEffect, useMemo, useRef } from 'react';
import { createChart, CrosshairMode, ColorType, IChartApi, ISeriesApi, CandlestickData } from 'lightweight-charts';

interface TradingViewChartProps {
  data: CandlestickData[];
}

export const TradingViewChart: React.FC<TradingViewChartProps> = ({ data }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);

  const sanitizedData = useMemo(() => {
    const map = new Map<string | number, CandlestickData>();
    for (const candle of data ?? []) {
      const key = typeof candle.time === 'number' ? candle.time : JSON.stringify(candle.time);
      map.set(key, candle);
    }
    const items = Array.from(map.values());
    items.sort((a, b) => {
      const ta = typeof a.time === 'number' ? a.time : Date.UTC(a.time.year, a.time.month - 1, a.time.day) / 1000;
      const tb = typeof b.time === 'number' ? b.time : Date.UTC(b.time.year, b.time.month - 1, b.time.day) / 1000;
      return ta - tb;
    });
    return items;
  }, [data]);

  useEffect(() => {
    if (!containerRef.current) return;
    const chart = createChart(containerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: '#FFFFFF' },
        textColor: '#64748B',
        fontFamily: 'IBM Plex Sans, sans-serif',
      },
      grid: {
        vertLines: { color: 'rgba(215,223,232,0.6)' },
        horzLines: { color: 'rgba(215,223,232,0.6)' },
      },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: {
        borderColor: 'rgba(215,223,232,0.6)',
      },
      timeScale: {
        borderColor: 'rgba(215,223,232,0.6)',
        timeVisible: true,
        secondsVisible: false,
      },
      height: 420,
    });

    const series = chart.addCandlestickSeries({
      upColor: '#16A34A',
      downColor: '#DC2626',
      borderVisible: false,
      wickUpColor: '#16A34A',
      wickDownColor: '#DC2626',
    });

    series.setData(sanitizedData);

    chartRef.current = chart;
    seriesRef.current = series;

    const resizeObserver = new ResizeObserver(() => {
      if (!containerRef.current || !chartRef.current) return;
      chartRef.current.applyOptions({ width: containerRef.current.clientWidth });
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      chart.remove();
    };
  }, []);

  useEffect(() => {
    if (seriesRef.current) {
      seriesRef.current.setData(sanitizedData);
    }
  }, [sanitizedData]);

  return <div ref={containerRef} className="w-full h-full" />;
};
