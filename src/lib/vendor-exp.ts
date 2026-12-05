export const EXP_THRESHOLDS=[0,150,500,1400,3500,7500,15000,30000] as const;
export type VendorStats={activeListings:number;completedSales:number;revenueUSD:number;ratingPercent:number;accountAgeDays:number;lostDisputes:number};
export function calculateExp(s:VendorStats){const ratingBonus=s.ratingPercent>80?Math.round((s.ratingPercent-80)*2):0;return Math.max(0,Math.floor(s.activeListings*5+s.completedSales*10+Math.floor(s.revenueUSD/50)+ratingBonus+s.accountAgeDays*0.5-s.lostDisputes*50));}
export function levelForExp(exp:number){let level=1;EXP_THRESHOLDS.forEach((threshold,index)=>{if(exp>=threshold)level=index+1});return level}
export function expProgress(exp:number){const level=levelForExp(exp);const current=EXP_THRESHOLDS[level-1]||0;const next=EXP_THRESHOLDS[level]??EXP_THRESHOLDS[EXP_THRESHOLDS.length-1]??0;return {level,current,next,nextExp:next-exp,percent:level>=8?100:Math.max(0,Math.min(100,((exp-current)/(next-current))*100))}}
