export const categories=['Pothole','Garbage','Water leakage','Drainage','Streetlight','Other'];
export const departments={'Pothole':'Roads & infrastructure','Garbage':'Sanitation','Water leakage':'Water services','Drainage':'Drainage services','Streetlight':'Electrical services','Other':'General services'};
export const statuses=['Reported','Assigned','In progress','Awaiting verification','Resolved','Disputed'];
export const colors={'Pothole':'#e77b41','Garbage':'#57986f','Water leakage':'#439dbe','Drainage':'#9b83c3','Streetlight':'#d6a23c','Other':'#87929b'};
export const priority=(severity=3,impact=3,age=0,reports=1)=>Math.round(Math.min(100,Math.max(0,severity*10+impact*6+Math.min(10,age)+Math.min(10,reports*2))));
export const label=n=>n>=75?'High':n>=45?'Medium':'Low';
const now=Date.now();
function seed(id,title,category,place,lat,lng,severity,impact,status,reports,days){return {id,title,category,place,lat,lng,severity,impact,status,reports,description:'Fictional demonstration record for the CivicLens prototype.',department:departments[category],createdAt:new Date(now-days*86400000).toISOString(),priority:priority(severity,impact,days,reports),history:[{status:'Reported',at:new Date(now-days*86400000).toISOString()},{status,at:new Date(now-days*3600000).toISOString()}],source:'Sample record'};}
export const seeds=[
seed('CL-1048','Large pothole near junction','Pothole','Krishna Nagar, Mathura',27.5052,77.6638,5,4,'Reported',7,1),
seed('CL-1047','Overflowing roadside waste','Garbage','Dampier Nagar, Mathura',27.495,77.678,4,3,'In progress',4,2),
seed('CL-1046','Water leaking onto road','Water leakage','Civil Lines, Mathura',27.488,77.688,4,4,'Assigned',3,1),
seed('CL-1045','Blocked storm drain','Drainage','Goverdhan Road, Mathura',27.500,77.650,3,3,'Awaiting verification',2,3),
seed('CL-1044','Streetlight not working','Streetlight','Janam Bhumi, Mathura',27.510,77.670,2,3,'Resolved',2,4),
seed('CL-1043','Damaged road surface','Pothole','Maholi Road, Mathura',27.480,77.661,3,3,'Resolved',5,5),
seed('CL-1042','Waste near public space','Garbage','Masani Road, Mathura',27.522,77.680,3,2,'Reported',1,1)
];
// City centres and synthetic demo pins. These do not represent verified complaints.
export const cities={
  Kanpur:{center:[26.4499,80.3319],sample:{place:'Kakadeo, Kanpur',lat:26.4737,lng:80.3069,text:'Large pothole near a local junction in Kakadeo.'},records:[
    seed('CL-K2101','Large pothole near junction','Pothole','Kakadeo, Kanpur',26.4737,80.3069,5,4,'Reported',7,1),
    seed('CL-K2102','Overflowing roadside waste','Garbage','Govind Nagar, Kanpur',26.4290,80.3060,4,3,'In progress',4,2),
    seed('CL-K2103','Water leaking onto road','Water leakage','Civil Lines, Kanpur',26.4660,80.3510,4,4,'Assigned',3,1),
    seed('CL-K2104','Blocked drain','Drainage','Naveen Market, Kanpur',26.4730,80.3450,3,3,'Awaiting verification',2,3),
    seed('CL-K2105','Streetlight not working','Streetlight','Kalyanpur, Kanpur',26.4950,80.2580,2,3,'Resolved',2,4),
    seed('CL-K2106','Damaged road surface','Pothole','Kidwai Nagar, Kanpur',26.4190,80.3260,3,3,'Resolved',5,5),
    seed('CL-K2107','Waste near public space','Garbage','Swaroop Nagar, Kanpur',26.4820,80.3200,3,2,'Reported',1,1)
  ]},
  Mathura:{center:[27.500,77.674],sample:{place:'Krishna Nagar, Mathura',lat:27.5052,lng:77.6638,text:'Large pothole on the road near Krishna Nagar junction.'},records:seeds}
};
export const cityStorage=city=>city==='Mathura'?'civiclens-v2':'civiclens-v2-kanpur';
export function distance(a,b){const rad=Math.PI/180;const dLat=(b.lat-a.lat)*rad,dLng=(b.lng-a.lng)*rad;const x=Math.sin(dLat/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dLng/2)**2;return 6371000*2*Math.atan2(Math.sqrt(x),Math.sqrt(1-x));}
export function duplicate(items,draft){return items.filter(x=>x.category===draft.category&&x.status!=='Resolved'&&distance(x,draft)<=100).sort((a,b)=>distance(a,draft)-distance(b,draft))[0];}
export function changeStatus(item,status,extra={}){return {...item,...extra,status,history:[...(item.history||[]),{status,at:new Date().toISOString()}]};}
export function demoAnalyze(text,chosen){const t=text.toLowerCase();const category=chosen||(/pothole|गड्ढ|gadd|road/.test(t)?'Pothole':/garbage|waste|कचरा|kachra/.test(t)?'Garbage':/leak|पानी|pani/.test(t)?'Water leakage':/drain|नाली|nali/.test(t)?'Drainage':/light|बत्ती/.test(t)?'Streetlight':'Other');return {category,title:category==='Other'?'Civic issue report':category+' reported',description:text.trim()||'Please describe the visible civic issue before submitting.',severity:3,impact:3,department:departments[category],source:'Local text draft · not Gemini'};}


// Export only structured, non-evidence fields. Escape CSV formulas and quotes.
export function reportsCsv(items){
  const fields=['id','category','department','status','priority','reports','createdAt'];
  const cell=value=>{
    let text=String(value??'');
    if(/^[\s]*[=+@-]/.test(text)||/^[\t\r\n]/.test(text))text="'"+text;
    return '"'+text.replaceAll('"','""')+'"';
  };
  return [fields.map(cell).join(','),...items.map(item=>fields.map(key=>cell(item[key])).join(','))].join('\r\n')+'\r\n';
}
