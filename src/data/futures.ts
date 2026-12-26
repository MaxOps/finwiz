import * as d3 from 'd3';

export interface FuturesContract {
  name: string;
  symbol: string;
  yahooSymbol: string;
  category: string;
  value: number;
  change: number;
  weekChange?: number;
  monthChange?: number;
  price?: number;
}

export interface FuturesCategory {
  name: string;
  children: Omit<FuturesContract, 'category'>[];
}

export const INITIAL_FUTURES_CATEGORIES: FuturesCategory[] = [
  {
    name: 'Indices',
    children: [
      {name: 'S&P 500', symbol: 'ES', yahooSymbol: 'ES=F', value: 420, change: 0.41},
      {name: 'Nasdaq 100', symbol: 'NQ', yahooSymbol: 'NQ=F', value: 310, change: 0.87},
      {name: 'DJIA', symbol: 'YM', yahooSymbol: 'YM=F', value: 180, change: 0.03},
      {name: 'Russell 2000', symbol: 'RTY', yahooSymbol: 'RTY=F', value: 95, change: 0.42},
      {name: 'Nikkei 225', symbol: 'NKD', yahooSymbol: 'NIY=F', value: 70, change: 1.82},
      {name: 'Euro Stoxx 50', symbol: 'FESX', yahooSymbol: '^STOXX50E', value: 55, change: 0.51},
      {name: 'DAX', symbol: 'FDAX', yahooSymbol: '^GDAXI', value: 48, change: 0.54},
      {name: 'VIX', symbol: 'VX', yahooSymbol: '^VIX', value: 40, change: -1.06},
    ],
  },
  {
    name: 'Rates',
    children: [
      {name: '10 Year Note', symbol: 'ZN', yahooSymbol: 'ZN=F', value: 220, change: 0.27},
      {name: '30 Year Bond', symbol: 'ZB', yahooSymbol: 'ZB=F', value: 110, change: 0.47},
      {name: '5 Year Note', symbol: 'ZF', yahooSymbol: 'ZF=F', value: 95, change: 0.21},
      {name: '2 Year Note', symbol: 'ZT', yahooSymbol: 'ZT=F', value: 85, change: 0.09},
      {name: 'Ultra 10 Year', symbol: 'TN', yahooSymbol: 'TN=F', value: 60, change: 0.31},
      {name: 'Ultra Bond', symbol: 'UB', yahooSymbol: 'UB=F', value: 45, change: 0.49},
      {name: '30 Day Fed Funds', symbol: 'ZQ', yahooSymbol: 'ZQ=F', value: 35, change: 0.0},
      {name: '3 Month SOFR', symbol: 'SR3', yahooSymbol: 'SR3=F', value: 30, change: 0.02},
    ],
  },
  {
    name: 'Energy',
    children: [
      {name: 'Crude Oil WTI', symbol: 'CL', yahooSymbol: 'CL=F', value: 280, change: -0.65},
      {name: 'Crude Oil Brent', symbol: 'BZ', yahooSymbol: 'BZ=F', value: 160, change: -0.36},
      {name: 'Natural Gas', symbol: 'NG', yahooSymbol: 'NG=F', value: 90, change: 1.87},
      {name: 'Gasoline RBOB', symbol: 'RB', yahooSymbol: 'RB=F', value: 55, change: -0.36},
      {name: 'Heating Oil', symbol: 'HO', yahooSymbol: 'HO=F', value: 45, change: -0.15},
      {name: 'Gasoil', symbol: 'G', yahooSymbol: 'G=F', value: 30, change: -2.66},
      {name: 'Ethanol', symbol: 'EH', yahooSymbol: 'EH=F', value: 12, change: 2.44},
    ],
  },
  {
    name: 'Metals',
    children: [
      {name: 'Gold', symbol: 'GC', yahooSymbol: 'GC=F', value: 250, change: 1.12},
      {name: 'Silver', symbol: 'SI', yahooSymbol: 'SI=F', value: 80, change: 1.37},
      {name: 'Copper', symbol: 'HG', yahooSymbol: 'HG=F', value: 70, change: -0.32},
      {name: 'Platinum', symbol: 'PL', yahooSymbol: 'PL=F', value: 25, change: 0.05},
      {name: 'Palladium', symbol: 'PA', yahooSymbol: 'PA=F', value: 18, change: -2.44},
      {name: 'Aluminum', symbol: 'ALI', yahooSymbol: 'ALI=F', value: 15, change: 0.18},
    ],
  },
  {
    name: 'Grains',
    children: [
      {name: 'Soybeans', symbol: 'ZS', yahooSymbol: 'ZS=F', value: 110, change: 1.54},
      {name: 'Corn', symbol: 'ZC', yahooSymbol: 'ZC=F', value: 95, change: 1.11},
      {name: 'Wheat', symbol: 'ZW', yahooSymbol: 'ZW=F', value: 55, change: 0.0},
      {name: 'Soybean Meal', symbol: 'ZM', yahooSymbol: 'ZM=F', value: 40, change: 0.79},
      {name: 'Soybean Oil', symbol: 'ZL', yahooSymbol: 'ZL=F', value: 35, change: 0.67},
      {name: 'Oats', symbol: 'ZO', yahooSymbol: 'ZO=F', value: 12, change: 3.64},
      {name: 'Rough Rice', symbol: 'ZR', yahooSymbol: 'ZR=F', value: 10, change: -0.85},
      {name: 'Canola', symbol: 'RS', yahooSymbol: 'RS=F', value: 8, change: -0.01},
    ],
  },
  {
    name: 'Softs & Meats',
    children: [
      {name: 'Live Cattle', symbol: 'LE', yahooSymbol: 'LE=F', value: 55, change: 2.93},
      {name: 'Coffee', symbol: 'KC', yahooSymbol: 'KC=F', value: 45, change: -0.74},
      {name: 'Cocoa', symbol: 'CC', yahooSymbol: 'CC=F', value: 40, change: 0.46},
      {name: 'Sugar', symbol: 'SB', yahooSymbol: 'SB=F', value: 35, change: -0.28},
      {name: 'Cotton', symbol: 'CT', yahooSymbol: 'CT=F', value: 25, change: 0.14},
      {name: 'Lean Hogs', symbol: 'HE', yahooSymbol: 'HE=F', value: 30, change: -0.13},
      {name: 'Feeder Cattle', symbol: 'GF', yahooSymbol: 'GF=F', value: 22, change: -0.89},
      {name: 'Lumber', symbol: 'LBR', yahooSymbol: 'LBR=F', value: 15, change: -0.18},
    ],
  },
  {
    name: 'Currencies',
    children: [
      {name: 'EUR', symbol: '6E', yahooSymbol: '6E=F', value: 140, change: -0.62},
      {name: 'JPY', symbol: '6J', yahooSymbol: '6J=F', value: 90, change: -0.59},
      {name: 'GBP', symbol: '6B', yahooSymbol: '6B=F', value: 70, change: -0.1},
      {name: 'AUD', symbol: '6A', yahooSymbol: '6A=F', value: 45, change: -0.61},
      {name: 'CAD', symbol: '6C', yahooSymbol: '6C=F', value: 40, change: 0.1},
      {name: 'CHF', symbol: '6S', yahooSymbol: '6S=F', value: 30, change: -0.45},
      {name: 'NZD', symbol: '6N', yahooSymbol: '6N=F', value: 18, change: -0.85},
      {name: 'USD Index', symbol: 'DX', yahooSymbol: 'DX=F', value: 55, change: 0.46},
      {name: 'Bitcoin', symbol: 'BTC', yahooSymbol: 'BTC=F', value: 85, change: -1.96},
    ],
  },
];

export function flattenFutures(categories: FuturesCategory[] = INITIAL_FUTURES_CATEGORIES): FuturesContract[] {
  return categories.flatMap((cat) =>
    cat.children.map((item) => ({
      ...item,
      category: cat.name,
    })),
  );
}

export function formatChange(val: number): string {
  const rounded = Number(val.toFixed(2));
  const sign = rounded > 0 ? '+' : '';
  return `${sign}${rounded.toFixed(2)}%`;
}

export const HEATMAP_COLOR_SCALE = d3
  .scaleLinear<string>()
  .domain([-3, -1.5, -0.3, 0, 0.3, 1.5, 3])
  .range(['#8c1d18', '#b92b27', '#c9564e', '#475569', '#3f7d58', '#256c44', '#14532d'])
  .clamp(true);
