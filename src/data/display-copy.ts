// Presentation-only edits. CMS source, review quotations, pricing and URLs remain intact.
const plainPackages:Record<string,string> = {
 'A beautiful layered cut with expert styling included':'Layered haircut with styling.',
 'A nourishing hot oil head massage to revive and relax during your midday break':'Hot oil head massage.',
 'A quick, beautiful mani-pedi combo perfect for a midday refresh':'Basic manicure and pedicure.',
 'Dual relaxation — head and back massage to melt away midday tension':'Head and back massage.',
 'A luxurious midday hair spa treatment to restore moisture and shine':'Midday hair spa treatment.',
 'A refreshing facial to brighten and revive your skin in the middle of your day':'Basic facial.',
 'A one-hour relaxing full body massage at an exclusive midday price':'One-hour full body massage.',
 'Get beautiful nail extensions during your midday break at a special price':'Midday nail extensions.',
 'Classic manicure + pedicure + soothing foot massage at a great combo price':'Classic manicure, pedicure and foot massage.',
 'Root color touch-up plus a beautiful blow dry finish — look refreshed in one visit':'Root colour touch-up and blow dry.',
 'Wash, trim and blowdry combo — a complete hair refresh at midday value pricing':'Hair wash, trim and blow dry.',
 'Gelish pedicure + gelish manicure + relaxing foot massage — the complete nail treat':'Gelish manicure, pedicure and foot massage.',
};
export function displayCopy(value:string):string {
 return String(value||'').replace(/(\d)\s*[—–]\s*(?=\d)/g, '$1 to ').replace(/\s*[—–]\s*/g, ': ').replace(/([^.!?;,\n]+,\s+[^.!?;,\n]+),\s+(and|or)\s+/gi, '$1 $2 ');
}
export function packageCopy(value:string):string {
 if(Object.hasOwn(plainPackages,value))return plainPackages[value];
 return displayCopy(value);
}

// Keep a category label distinct from the specific package name.
export function packageTitle(title:string,category:string):string {
 const name=String(title||'').trim(), label=String(category||'').trim();
 if(label&&name.toLowerCase().startsWith(label.toLowerCase())){
  const rest=name.slice(label.length).replace(/^\s*[:–—-]\s*/, '').trim();
  if(rest && rest!==name) return displayCopy(rest);
 }
 return displayCopy(name);
}
