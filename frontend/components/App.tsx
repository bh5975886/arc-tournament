"use client";
import { useEffect, useState } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { parseEther, formatEther } from "viem";
import { ConnectButton } from "./ConnectButton";

const ADDR = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "0x0") as `0x${string}`;
const ABI = [
  { name: "create", type: "function", stateMutability: "nonpayable", inputs: [{ name: "name", type: "string" }, { name: "game", type: "string" }, { name: "entryFee", type: "uint256" }, { name: "maxPlayers", type: "uint256" }, { name: "feeBps", type: "uint256" }], outputs: [] },
  { name: "join", type: "function", stateMutability: "payable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "close", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "settle", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }, { name: "ranked", type: "address[]" }], outputs: [] },
  { name: "getTournament", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "tuple", components: [{ name: "organizer", type: "address" }, { name: "name", type: "string" }, { name: "game", type: "string" }, { name: "entryFee", type: "uint256" }, { name: "maxPlayers", type: "uint256" }, { name: "prizePool", type: "uint256" }, { name: "feeBps", type: "uint256" }, { name: "status", type: "uint8" }, { name: "createdAt", type: "uint256" }] }] },
  { name: "getPlayers", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "address[]" }] },
  { name: "getWinners", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "address[]" }] },
  { name: "totalTournaments", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;
const STATUS = ["Open","Closed","Settled"];
const fmt = (a: string) => `${a.slice(0,6)}...${a.slice(-4)}`;
const MEDAL = ["🥇","🥈","🥉"];

export default function App() {
  const { address, isConnected } = useAccount();
  const [tab, setTab] = useState<"view"|"create">("view");
  const [viewId, setViewId] = useState("0");
  const [ranked, setRanked] = useState("");
  const [form, setForm] = useState({ name: "", game: "", entry: "5", max: "16", fee: "10" });
  const { data: total, refetch: rTotal } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalTournaments" });
  const { data: t, refetch: rT } = useReadContract({ address: ADDR, abi: ABI, functionName: "getTournament", args: [BigInt(viewId||"0")] });
  const { data: players, refetch: rP } = useReadContract({ address: ADDR, abi: ABI, functionName: "getPlayers", args: [BigInt(viewId||"0")] });
  const { data: winners, refetch: rW } = useReadContract({ address: ADDR, abi: ABI, functionName: "getWinners", args: [BigInt(viewId||"0")] });
  const { writeContract, data: txHash, isPending, reset } = useWriteContract();
  const { isSuccess, isLoading: isConfirming } = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: !!txHash } });
  useEffect(() => { if(!isSuccess) return; rTotal(); rT(); rP(); rW(); reset(); setForm({name:"",game:"",entry:"5",max:"16",fee:"10"}); setRanked(""); setTab("view"); }, [isSuccess]); // eslint-disable-line
  const busy = isPending || isConfirming;
  const isOrganizer = address?.toLowerCase() === t?.organizer.toLowerCase();
  const joined = players?.some(p => p.toLowerCase() === address?.toLowerCase());
  const rankedAddrs = ranked.split("\n").map(s=>s.trim()).filter(s=>s.startsWith("0x"));

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col">
      <header className="border-b border-gray-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3"><span className="text-2xl">🏆</span><span className="font-bold text-lg">Arc Tournament</span><span className="text-xs bg-yellow-500/20 text-yellow-400 border border-yellow-500/30 px-2 py-0.5 rounded-full">{total?.toString() ?? "0"} events</span></div>
        <ConnectButton />
      </header>
      <main className="flex-1 max-w-xl mx-auto w-full px-4 py-8 space-y-6">
        <div className="text-center"><h1 className="text-4xl font-extrabold bg-gradient-to-br from-yellow-300 to-amber-500 bg-clip-text text-transparent">Tournaments 🏆</h1><p className="text-gray-400 text-sm mt-1">Pay entry, compete, winners split the pool</p></div>
        {busy && <div className="text-center text-sm text-yellow-400 bg-yellow-500/10 border border-yellow-500/20 rounded-xl py-3 animate-pulse">{isPending ? "Confirm in wallet..." : "Processing..."}</div>}
        <div className="flex gap-2">{(["view","create"] as const).map(x => <button key={x} onClick={() => setTab(x)} className={`flex-1 py-2 rounded-xl text-sm font-semibold capitalize transition-all ${tab===x?"bg-yellow-500 text-black":"bg-gray-800 text-gray-400 hover:bg-gray-700"}`}>{x==="create"?"Create":"View"}</button>)}</div>
        {tab === "create" && <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
          <div className="grid grid-cols-2 gap-3"><div className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">Name</label><input value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} placeholder="Summer Cup" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-yellow-500" /></div><div className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">Game</label><input value={form.game} onChange={e=>setForm(f=>({...f,game:e.target.value}))} placeholder="Chess" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-yellow-500" /></div></div>
          <div className="grid grid-cols-3 gap-3">{[["entry","Entry (USDC)"],["max","Max Players"],["fee","Org Fee %"]].map(([k,l])=><div key={k} className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">{l}</label><input value={(form as any)[k]} onChange={e=>setForm(f=>({...f,[k]:e.target.value}))} type="number" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-yellow-500" /></div>)}</div>
          <button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"create",args:[form.name,form.game,parseEther(form.entry||"0"),BigInt(form.max||"2"),BigInt(Math.floor(Number(form.fee||"0")*100))]})} disabled={!isConnected||busy||!form.name} className="w-full py-3 font-bold rounded-xl bg-gradient-to-r from-yellow-400 to-amber-500 text-black hover:opacity-90 disabled:opacity-40">{busy?"...":"Create Tournament 🏆"}</button>
        </div>}
        {tab === "view" && <div className="space-y-4">
          <input value={viewId} onChange={e=>setViewId(e.target.value)} placeholder="Tournament ID" type="number" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-yellow-500" />
          {t && <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
            <div className="flex justify-between items-start"><div><h3 className="font-bold text-lg">{t.name}</h3><p className="text-xs text-gray-500">{t.game} · by {fmt(t.organizer)}</p></div><span className={`text-xs px-2 py-1 rounded-full font-semibold ${t.status===0?"bg-yellow-500/20 text-yellow-400":t.status===1?"bg-orange-500/20 text-orange-400":"bg-green-500/20 text-green-400"}`}>{STATUS[t.status]}</span></div>
            <div className="grid grid-cols-3 gap-2 text-center"><div className="bg-gray-800 rounded-xl p-3"><div className="text-xs text-gray-500">Entry</div><div className="font-bold text-yellow-400">{formatEther(t.entryFee)}</div></div><div className="bg-yellow-500/10 border border-yellow-500/20 rounded-xl p-3"><div className="text-xs text-yellow-400">Prize Pool</div><div className="font-bold text-yellow-300">{formatEther(t.prizePool)}</div></div><div className="bg-gray-800 rounded-xl p-3"><div className="text-xs text-gray-500">Players</div><div className="font-bold">{players?.length||0}/{t.maxPlayers.toString()}</div></div></div>
            {winners && winners.length > 0 && <div className="space-y-1">{winners.map((w,i)=><div key={i} className="flex items-center gap-2 text-sm bg-gray-800 rounded-lg px-3 py-2"><span>{MEDAL[i]}</span><span className="font-mono text-gray-300">{fmt(w)}</span></div>)}</div>}
            {t.status===0 && !joined && <button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"join",args:[BigInt(viewId)],value:t.entryFee})} disabled={!isConnected||busy} className="w-full py-3 bg-yellow-500 text-black font-bold rounded-xl hover:bg-yellow-400 disabled:opacity-40">{busy?"...":`Join — ${formatEther(t.entryFee)} USDC`}</button>}
            {t.status===0 && joined && <div className="text-center text-green-400 text-sm font-semibold">✅ You're registered</div>}
            {t.status===0 && isOrganizer && <button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"close",args:[BigInt(viewId)]})} disabled={busy} className="w-full py-2 bg-gray-700 text-white font-semibold rounded-xl hover:bg-gray-600 disabled:opacity-40 text-sm">{busy?"...":"Close Registration"}</button>}
            {t.status===1 && isOrganizer && <div className="space-y-2 bg-gray-800/50 rounded-xl p-3">
              <p className="text-xs text-gray-400">Enter winners (1st, 2nd, 3rd — one address per line):</p>
              <textarea value={ranked} onChange={e=>setRanked(e.target.value)} rows={3} placeholder={"0x...(1st)\n0x...(2nd)\n0x...(3rd)"} className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none resize-none" />
              <button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"settle",args:[BigInt(viewId),rankedAddrs as `0x${string}`[]]})} disabled={busy||rankedAddrs.length===0} className="w-full py-2 bg-green-500 text-black font-bold rounded-lg hover:bg-green-400 disabled:opacity-40 text-sm">{busy?"...":"Settle & Pay Prizes"}</button>
            </div>}
          </div>}
        </div>}
      </main>
      <footer className="border-t border-gray-800 py-4 text-center text-gray-600 text-xs">Built on <a href="https://arc.network" target="_blank" rel="noopener noreferrer" className="text-yellow-400 hover:underline">Arc Network</a></footer>
    </div>
  );
}
