// Fuller plate 8 in image coordinates at 720 px. Approximate fit to the rim.
export const scale=.13, yaw=-1.36, east=31, south=-7, floor=21;
const c=Math.cos(yaw), s=Math.sin(yaw);
export function shelf(x,z,h){
  if(x< -28||x>72||z< -62||z>48)return h;
  const u=380+((x-east)*c-(z-south)*s)/scale;
  const v=180+((x-east)*s+(z-south)*c)/scale;
  const back=53+.0015*(u-380)**2;
  const front=242+.0005*(u-390)**2+164*Math.max(0,Math.min(1,(254-u)/94));
  const t=Math.max(0,Math.min(1,(u-44)/48,(712-u)/42,(v-back+68)/59,(front+64-v)/64));
  return h+(floor-h)*t*t*(3-2*t);
}
