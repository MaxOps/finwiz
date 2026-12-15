// Hierarchical futures data modelled after Finviz Futures Map.
// value ≈ relative notional open interest (for sizing)
// change = percent change (for color)

const futuresData = {
  name: "Futures",
  children: [
    {
      name: "Indices",
      children: [
        { name: "S&P 500", symbol: "ES", value: 420, change: 0.41 },
        { name: "Nasdaq 100", symbol: "NQ", value: 310, change: 0.87 },
        { name: "DJIA", symbol: "YM", value: 180, change: 0.03 },
        { name: "Russell 2000", symbol: "RTY", value: 95, change: 0.42 },
        { name: "Nikkei 225", symbol: "NKD", value: 70, change: 1.82 },
        { name: "Euro Stoxx 50", symbol: "FESX", value: 55, change: 0.51 },
        { name: "DAX", symbol: "FDAX", value: 48, change: 0.54 },
        { name: "VIX", symbol: "VX", value: 40, change: -1.06 }
      ]
    },
    {
      name: "Rates",
      children: [
        { name: "10 Year Note", symbol: "ZN", value: 220, change: 0.27 },
        { name: "30 Year Bond", symbol: "ZB", value: 110, change: 0.47 },
        { name: "5 Year Note", symbol: "ZF", value: 95, change: 0.21 },
        { name: "2 Year Note", symbol: "ZT", value: 85, change: 0.09 },
        { name: "Ultra 10 Year", symbol: "TN", value: 60, change: 0.31 },
        { name: "Ultra Bond", symbol: "UB", value: 45, change: 0.49 },
        { name: "30 Day Fed Funds", symbol: "ZQ", value: 35, change: 0.00 },
        { name: "3 Month SOFR", symbol: "SR3", value: 30, change: 0.02 }
      ]
    },
    {
      name: "Energy",
      children: [
        { name: "Crude Oil WTI", symbol: "CL", value: 280, change: -0.65 },
        { name: "Crude Oil Brent", symbol: "BZ", value: 160, change: -0.36 },
        { name: "Natural Gas", symbol: "NG", value: 90, change: 1.87 },
        { name: "Gasoline RBOB", symbol: "RB", value: 55, change: -0.36 },
        { name: "Heating Oil", symbol: "HO", value: 45, change: -0.15 },
        { name: "Gasoil", symbol: "G", value: 30, change: -2.66 },
        { name: "Ethanol", symbol: "EH", value: 12, change: 2.44 }
      ]
    },
    {
      name: "Metals",
      children: [
        { name: "Gold", symbol: "GC", value: 250, change: 1.12 },
        { name: "Silver", symbol: "SI", value: 80, change: 1.37 },
        { name: "Copper", symbol: "HG", value: 70, change: -0.32 },
        { name: "Platinum", symbol: "PL", value: 25, change: 0.05 },
        { name: "Palladium", symbol: "PA", value: 18, change: -2.44 },
        { name: "Aluminum", symbol: "ALI", value: 15, change: 0.18 }
      ]
    },
    {
      name: "Grains",
      children: [
        { name: "Soybeans", symbol: "ZS", value: 110, change: 1.54 },
        { name: "Corn", symbol: "ZC", value: 95, change: 1.11 },
        { name: "Wheat", symbol: "ZW", value: 55, change: 0.00 },
        { name: "Soybean Meal", symbol: "ZM", value: 40, change: 0.79 },
        { name: "Soybean Oil", symbol: "ZL", value: 35, change: 0.67 },
        { name: "Oats", symbol: "ZO", value: 12, change: 3.64 },
        { name: "Rough Rice", symbol: "ZR", value: 10, change: -0.85 },
        { name: "Canola", symbol: "RS", value: 8, change: -0.01 }
      ]
    },
    {
      name: "Softs & Meats",
      children: [
        { name: "Live Cattle", symbol: "LE", value: 55, change: 2.93 },
        { name: "Coffee", symbol: "KC", value: 45, change: -0.74 },
        { name: "Cocoa", symbol: "CC", value: 40, change: 0.46 },
        { name: "Sugar", symbol: "SB", value: 35, change: -0.28 },
        { name: "Cotton", symbol: "CT", value: 25, change: 0.14 },
        { name: "Lean Hogs", symbol: "HE", value: 30, change: -0.13 },
        { name: "Feeder Cattle", symbol: "GF", value: 22, change: -0.89 },
        { name: "Lumber", symbol: "LBR", value: 15, change: -0.18 }
      ]
    },
    {
      name: "Currencies",
      children: [
        { name: "EUR", symbol: "6E", value: 140, change: -0.62 },
        { name: "JPY", symbol: "6J", value: 90, change: -0.59 },
        { name: "GBP", symbol: "6B", value: 70, change: -0.10 },
        { name: "AUD", symbol: "6A", value: 45, change: -0.61 },
        { name: "CAD", symbol: "6C", value: 40, change: 0.10 },
        { name: "CHF", symbol: "6S", value: 30, change: -0.45 },
        { name: "NZD", symbol: "6N", value: 18, change: -0.85 },
        { name: "USD Index", symbol: "DX", value: 55, change: 0.46 },
        { name: "Bitcoin", symbol: "BTC", value: 85, change: -1.96 }
      ]
    }
  ]
};
