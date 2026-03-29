/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useRef, useEffect } from 'react';
import { GoogleGenAI, Type } from "@google/genai";
import { Upload, TrendingUp, TrendingDown, AlertCircle, Loader2, RefreshCw, ChevronRight, BarChart2, Bell } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import { Toaster, toast } from 'sonner';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// Utility for tailwind classes
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface SignalResponse {
  signal: 'BUY' | 'SELL' | 'NEUTRAL';
  entry: string;
  tp: string;
  sl: string;
  riskReward: string;
  alerts: string[];
  reasoning: string;
}

export default function App() {
  const [image, setImage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<SignalResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tradingMode, setTradingMode] = useState<'SCALPING' | 'DAY_TRADING' | 'SWING'>('DAY_TRADING');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImage(reader.result as string);
        setResult(null);
        setError(null);
      };
      reader.readAsDataURL(file);
    }
  };

  const analyzeChart = async () => {
    if (!image) return;

    setIsLoading(true);
    setError(null);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      
      const base64Data = image.split(',')[1];
      
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [
          {
            parts: [
              {
                text: `Analyze this trading chart image strictly following ICT (Inner Circle Trader) concepts. 
                
                TRADING MODE: ${tradingMode}
                - If SCALPING: Focus on 1m, 5m, and 15m timeframes. Look for quick liquidity sweeps and FVG retests. Targets should be immediate liquidity pools.
                - If DAY_TRADING: Focus on 15m, 1h, and 4h timeframes. Look for AMD patterns within the daily cycle. Targets should be daily liquidity (PDH/PDL).
                - If SWING: Focus on 4h, Daily, and Weekly timeframes. Look for long-term order flow and institutional sponsorship. Targets should be major weekly/monthly liquidity.

                Your analysis must identify and consider:
                1. LIQUIDITY: Identify Major (PDH/PDL, PWH/PWL), Medium (Hourly structure), and Minor liquidity levels. Look for "Liquidity Grabs" or "Sweeps".
                2. MARKET STRUCTURE: Identify Strong Highs/Lows (those that caused manipulation and break of structure) and Weak Highs/Lows. Look for Market Structure Shifts (MSS/MS).
                3. AMD PATTERN: Check for Accumulation (Asia Range), Manipulation (London Trap), and Distribution (NY Move).
                4. INEFFICIENCIES: Identify Fair Value Gaps (FVG) and High Volume Imbalances (HVI).
                5. PREMIUM/DISCOUNT: Determine if price is in a Premium (sell zone) or Discount (buy zone) relative to the dealing range or Daily Open.
                6. ORDER BLOCKS: Look for Order Blocks, Breaker Blocks, or Rejection Blocks.
                
                Based on these ICT rules, determine if it's a 'BUY', 'SELL', or 'NEUTRAL' signal. 
                
                SNIPER ENTRY REQUIREMENT:
                The 'entry' price MUST be a "Sniper Entry". This means you should not just give a general area, but a precise level based on:
                - Consequent Encroachment (50%) of a Fair Value Gap (FVG).
                - Mean Threshold (50%) of an Order Block.
                - The exact level of a liquidity sweep or a Breaker Block retest.
                Aim for the highest precision to minimize drawdown.
                
                RISK MANAGEMENT REQUIREMENT:
                You MUST calculate the Take Profit (TP) and Stop Loss (SL) to ensure a strict 1:6 Risk-to-Reward ratio. 
                The distance from Entry to TP must be exactly 6 times the distance from Entry to SL.
                
                Provide a recommended Entry Price, Take Profit (TP), Stop Loss (SL) levels, and confirm the Risk:Reward ratio is 1:6.
                
                KEY ALERTS:
                Identify any critical ICT events that would trigger an immediate alert for a trader. These should be short, punchy statements like:
                - "Major Liquidity Sweep Detected at PDH"
                - "Bullish FVG Imbalance Identified"
                - "Market Structure Shift (MSS) Confirmed"
                - "AMD Manipulation Phase Complete"
                Return these as an array of strings in the 'alerts' field.
                
                ENHANCED REASONING REQUIREMENTS:
                In the reasoning section, provide a detailed breakdown of the ICT concepts identified. 
                For EACH concept mentioned (e.g., Liquidity Grab, FVG, MSS, Order Block), include:
                - A clear identification of where it is on the chart.
                - A brief explanation of what that concept means and why it is significant for this specific trade setup.
                Example: "Liquidity Grab: Price swept the Previous Daily High (PDH), which is a major liquidity pool. This indicates that institutional sellers have likely triggered buy stops to build their short positions before a reversal."
                
                Use Markdown formatting for the reasoning to make it readable (e.g., bold headers for concepts).
                Return the response in JSON format.`,
              },
              {
                inlineData: {
                  mimeType: "image/png",
                  data: base64Data,
                },
              },
            ],
          },
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              signal: { type: Type.STRING, enum: ["BUY", "SELL", "NEUTRAL"] },
              entry: { type: Type.STRING },
              tp: { type: Type.STRING },
              sl: { type: Type.STRING },
              riskReward: { type: Type.STRING },
              alerts: { type: Type.ARRAY, items: { type: Type.STRING } },
              reasoning: { type: Type.STRING },
            },
            required: ["signal", "entry", "tp", "sl", "riskReward", "alerts", "reasoning"],
          },
        },
      });

      const data = JSON.parse(response.text || '{}') as SignalResponse;
      setResult(data);

      // Trigger alerts
      if (data.alerts && data.alerts.length > 0) {
        data.alerts.forEach((alert, index) => {
          setTimeout(() => {
            toast.info(alert, {
              icon: <Bell className="w-4 h-4" />,
              duration: 5000,
            });
          }, index * 500);
        });
      }
    } catch (err) {
      console.error(err);
      setError("Failed to analyze the chart. Please try again with a clearer image.");
    } finally {
      setIsLoading(false);
    }
  };

  const reset = () => {
    setImage(null);
    setResult(null);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="min-h-screen p-4 md:p-8 max-w-5xl mx-auto">
      <Toaster position="top-right" richColors />
      {/* Header */}
      <header className="mb-8 flex items-center justify-between border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3">
          <div className="bg-slate-900 p-2 rounded-lg">
            <BarChart2 className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">ICT SIGNAL AI</h1>
            <p className="text-xs font-mono text-slate-500 uppercase tracking-widest">ICT Rules Engine v2.0</p>
          </div>
        </div>
        {image && (
          <button 
            onClick={reset}
            className="text-xs font-mono flex items-center gap-2 text-slate-500 hover:text-slate-900 transition-colors"
          >
            <RefreshCw className="w-3 h-3" /> RESET
          </button>
        )}
      </header>

      <main className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Upload & Preview */}
        <div className="lg:col-span-7 space-y-6">
          {!image ? (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="border-2 border-dashed border-slate-300 rounded-2xl p-12 flex flex-col items-center justify-center bg-white hover:border-slate-400 transition-all cursor-pointer group"
              onClick={() => fileInputRef.current?.click()}
            >
              <div className="bg-slate-50 p-4 rounded-full mb-4 group-hover:bg-slate-100 transition-colors">
                <Upload className="w-8 h-8 text-slate-400 group-hover:text-slate-600" />
              </div>
              <h3 className="text-lg font-medium text-slate-900">Upload Trading Chart</h3>
              <p className="text-sm text-slate-500 mt-2 text-center max-w-xs">
                Drag and drop your screenshot or click to browse. Supports PNG, JPG.
              </p>
              <input 
                type="file" 
                ref={fileInputRef}
                onChange={handleImageUpload}
                accept="image/*"
                className="hidden"
              />
            </motion.div>
          ) : (
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm"
            >
              <div className="p-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                <span className="text-[10px] font-mono text-slate-400 uppercase tracking-widest">Source Image</span>
                <span className="text-[10px] font-mono text-slate-400">CHART_PREVIEW_01.PNG</span>
              </div>
              <div className="relative aspect-video bg-slate-100">
                <img 
                  src={image} 
                  alt="Chart Preview" 
                  className="w-full h-full object-contain"
                  referrerPolicy="no-referrer"
                />
              </div>
              {!result && !isLoading && (
                <div className="p-4 space-y-4">
                  <div className="flex flex-wrap gap-2">
                    {(['SCALPING', 'DAY_TRADING', 'SWING'] as const).map((mode) => (
                      <button
                        key={mode}
                        onClick={() => setTradingMode(mode)}
                        className={cn(
                          "flex-1 py-2 px-3 rounded-lg text-[10px] font-mono border transition-all",
                          tradingMode === mode 
                            ? "bg-slate-900 text-white border-slate-900" 
                            : "bg-white text-slate-500 border-slate-200 hover:border-slate-300"
                        )}
                      >
                        {mode.replace('_', ' ')}
                      </button>
                    ))}
                  </div>
                  <button 
                    onClick={analyzeChart}
                    className="w-full bg-slate-900 text-white py-3 rounded-xl font-medium flex items-center justify-center gap-2 hover:bg-slate-800 transition-colors"
                  >
                    <RefreshCw className="w-4 h-4" /> ANALYZE {tradingMode.replace('_', ' ')}
                  </button>
                </div>
              )}
            </motion.div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-100 text-red-600 p-4 rounded-xl flex items-start gap-3">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <p className="text-sm">{error}</p>
            </div>
          )}
        </div>

        {/* Right Column: Results */}
        <div className="lg:col-span-5">
          <AnimatePresence mode="wait">
            {isLoading ? (
              <motion.div 
                key="loading"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="bg-white rounded-2xl border border-slate-200 p-8 flex flex-col items-center justify-center min-h-[400px]"
              >
                <Loader2 className="w-10 h-10 text-slate-300 animate-spin mb-4" />
                <p className="text-slate-500 font-mono text-xs uppercase tracking-widest animate-pulse">Scanning patterns...</p>
              </motion.div>
            ) : result ? (
              <motion.div 
                key="result"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="space-y-6"
              >
                {/* Signal Card */}
                <div className={cn(
                  "rounded-2xl border p-6 shadow-sm transition-colors",
                  result.signal === 'BUY' ? "bg-emerald-50 border-emerald-100" : 
                  result.signal === 'SELL' ? "bg-rose-50 border-rose-100" : 
                  "bg-slate-50 border-slate-100"
                )}>
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-[10px] font-mono text-slate-500 uppercase tracking-widest">Signal Detected</span>
                    {result.signal === 'BUY' ? (
                      <TrendingUp className="w-5 h-5 text-emerald-600" />
                    ) : result.signal === 'SELL' ? (
                      <TrendingDown className="w-5 h-5 text-rose-600" />
                    ) : (
                      <AlertCircle className="w-5 h-5 text-slate-400" />
                    )}
                  </div>
                  <h2 className={cn(
                    "text-4xl font-black tracking-tighter",
                    result.signal === 'BUY' ? "text-emerald-700" : 
                    result.signal === 'SELL' ? "text-rose-700" : 
                    "text-slate-700"
                  )}>
                    {result.signal}
                  </h2>
                </div>

                {/* Alerts Section */}
                {result.alerts && result.alerts.length > 0 && (
                  <div className="bg-amber-50 border border-amber-100 rounded-2xl p-4 space-y-2">
                    <div className="flex items-center gap-2 mb-2">
                      <Bell className="w-4 h-4 text-amber-600" />
                      <span className="text-[10px] font-mono text-amber-700 uppercase tracking-widest">Key Alerts</span>
                    </div>
                    {result.alerts.map((alert, i) => (
                      <div key={i} className="flex items-center gap-2 text-xs text-amber-800 font-medium">
                        <div className="w-1 h-1 rounded-full bg-amber-400" />
                        {alert}
                      </div>
                    ))}
                  </div>
                )}

                {/* Technical Levels */}
                <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                  <div className="p-3 border-b border-slate-100 bg-slate-50/50">
                    <span className="text-[10px] font-mono text-slate-400 uppercase tracking-widest">Technical Levels</span>
                  </div>
                  <div className="divide-y divide-slate-100">
                    <div className="data-row">
                      <span className="text-xs text-slate-500 uppercase flex items-center gap-2">
                        <ChevronRight className="w-3 h-3" /> Entry
                      </span>
                      <div className="flex items-center justify-between">
                        <span className="data-value text-slate-900">{result.entry}</span>
                        <span className="text-[8px] font-bold bg-slate-900 text-white px-1.5 py-0.5 rounded ml-2 tracking-tighter">SNIPER</span>
                      </div>
                    </div>
                    <div className="data-row">
                      <span className="text-xs text-slate-500 uppercase flex items-center gap-2">
                        <ChevronRight className="w-3 h-3" /> Take Profit
                      </span>
                      <span className="data-value text-emerald-600">{result.tp}</span>
                    </div>
                    <div className="data-row">
                      <span className="text-xs text-slate-500 uppercase flex items-center gap-2">
                        <ChevronRight className="w-3 h-3" /> Stop Loss
                      </span>
                      <span className="data-value text-rose-600">{result.sl}</span>
                    </div>
                    <div className="data-row">
                      <span className="text-xs text-slate-500 uppercase flex items-center gap-2">
                        <ChevronRight className="w-3 h-3" /> Risk:Reward
                      </span>
                      <span className="data-value text-slate-900">{result.riskReward}</span>
                    </div>
                  </div>
                </div>

                {/* Reasoning */}
                <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                  <span className="text-[10px] font-mono text-slate-400 uppercase tracking-widest block mb-4">Analysis Reasoning</span>
                  <div className="prose prose-slate prose-sm max-w-none text-slate-600 leading-relaxed">
                    <ReactMarkdown>
                      {result.reasoning}
                    </ReactMarkdown>
                  </div>
                </div>
              </motion.div>
            ) : (
              <div className="bg-slate-50 rounded-2xl border border-slate-200 border-dashed p-8 flex flex-col items-center justify-center min-h-[400px] text-center">
                <BarChart2 className="w-12 h-12 text-slate-200 mb-4" />
                <h4 className="text-slate-400 font-medium">No Analysis Yet</h4>
                <p className="text-xs text-slate-400 mt-2">Upload a chart and click analyze to see signals.</p>
              </div>
            )}
          </AnimatePresence>
        </div>
      </main>

      <footer className="mt-12 pt-8 border-t border-slate-200 text-center">
        <p className="text-[10px] font-mono text-slate-400 uppercase tracking-widest">
          Disclaimer: AI analysis is for educational purposes only. Not financial advice.
        </p>
      </footer>
    </div>
  );
}

