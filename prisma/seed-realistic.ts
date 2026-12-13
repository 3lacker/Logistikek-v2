import { PrismaClient } from '@prisma/client';
const db = new PrismaClient();
const DAY = 86400000;
const now = new Date();
const start = new Date(now); start.setUTCMonth(start.getUTCMonth()-3); start.setUTCHours(0,0,0,0);
const prefix = 'SIM-' + start.toISOString().slice(0,10);
let seed = 4217;
const rnd = () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const int = (a:number,b:number) => a+Math.floor(rnd()*(b-a+1));
const pick = <T>(a:T[]):T => a[int(0,a.length-1)]!;
const iso = (d:Date) => d.toISOString();
const day = (d:Date) => iso(d).slice(0,10);
const add = (d:Date,h:number) => new Date(+d+h*3600000);
const phone = () => '06'+String(int(10000000,99999999));
const cities = ['Casablanca','Rabat','Tanger','Larache','Tétouan','Fès','Meknès','Marrakech','Agadir','Oujda','Kénitra','El Jadida'];
const first = ['Youssef','Amine','Salma','Imane','Omar','Sara','Hamza','Nadia','Mehdi','Aya'];
const last = ['Amrani','Bennani','El Idrissi','Alaoui','Berrada','Mansouri','Chraibi','Tazi'];
const person = () => pick(first)+' '+pick(last);
const goods = ['Vêtements','Chaussures','Accessoires','Cosmétiques','Décoration','Articles maison'];
const money = (n:number) => Math.round(n*100)/100;
type Parcel = {id:string;code:string;client:string;shop:string;source:string;dest:string;driver:string;collector:string;price:number;created:Date;pickup:Date;dispatch:Date;delivery:Date;outcome:string};
const parcels:Parcel[]=[];
async function main(){
 if(process.env.ALLOW_SIMULATION_SEED !== 'true' || process.env.NODE_ENV === 'production') throw Error('Development only: set ALLOW_SIMULATION_SEED=true');
 if(await db.agence.findFirst({where:{id:{startsWith:prefix}}})) throw Error('Simulation already exists for this period; use a fresh development database.');
 await db.$transaction(async tx=>{
 const network=[];
 for(const [i,city] of cities.entries()){
 const id=`${prefix}-A${i}`, nom=`Agence ${city} (${prefix})`;
 await tx.agence.create({data:{id,nom,email:`${id}@example.test`,telephone:phone(),region:city,createdAt:start}});
 const drivers:string[]=[], collectors:string[]=[];
 for(let j=0;j<5;j++){const key=`${id}-L${j}`,name=person()+' '+key;drivers.push(name);await tx.livreur.create({data:{id:key,nom:name,agenceName:nom,email:`${key}@example.test`,telephone:phone(),region:city,createdAt:start}});}
 for(let j=0;j<2;j++){const key=`${id}-R${j}`,name=person()+' '+key;collectors.push(name);await tx.ramasseur.create({data:{id:key,nom:name,agenceName:nom,email:`${key}@example.test`,telephone:phone(),region:city,createdAt:start}});}
 network.push({nom,city,drivers,collectors});
 }
 const clients=[];
 for(let i=0;i<80;i++){
 const id=`${prefix}-C${i}`,nom=`${pick(['Atlas','Nour','Sahara','Rif','Medina'])} ${pick(['Shop','Mode','Market','Maison'])} ${id}`,agency=pick(network);
 const registered=add(start,i<25?0:int(1,65)*24); const shops=[];
 await tx.clientAccount.create({data:{id,nom,email:`${id}@example.test`,telephone:phone(),ville:agency.city,agenceName:agency.nom,dateInscription:day(registered),createdAt:registered}});
 for(let j=0;j<int(1,3);j++){const sid=`${id}-B${j}`,name=`Boutique ${sid}`; await tx.boutique.create({data:{id:sid,nom:name,clientName:nom,telephone:phone(),ville:agency.city,adresse:'Quartier centre, '+agency.city,createdAt:registered}});shops.push({id:sid,name});}
 clients.push({id,nom,agency,registered,shops,weight:int(1,5)});
 }
 let n=0;
 for(let d=new Date(start);+d<+now;d=add(d,24)){
 const weekend=[0,6].includes(d.getUTCDay());
 const eligible=clients.filter(c=>+c.registered<=+d);
 for(let j=0;j<(weekend?int(55,90):int(120,190));j++){
 const c=pick(eligible);if(rnd()>0.9) continue;
 const shop=pick(c.shops),dest=rnd()<.3?c.agency:pick(network),created=add(d,int(8,18));if(created>now)continue;
 const id=`${prefix}-P${++n}`,code=id,price=int(10,90)*5,driver=pick(dest.drivers),collector=c.agency.collectors[(Number(shop.id.split('-B').pop())+d.getUTCDate())%2]!;
 const pickup=add(d,20),dispatch=add(d,32),delivery=add(d,int(55,82));
 const r=rnd(),outcome=r<.80?'Livré':r<.89?'Refusé':r<.95?'Injoignable':'Reporté';
 const stages=[{s:'Nouveau',t:created,a:c.nom,role:'client'},{s:'Pick up',t:pickup,a:c.nom,role:'client'},{s:'Ramassé',t:add(pickup,1),a:collector,role:'ramasseur'},{s:'Reçu par Warehouse',t:add(pickup,3),a:c.agency.nom,role:'agence'},{s:'À dispatch',t:dispatch,a:c.agency.nom,role:'agence'},{s:'Mise à Distribution',t:add(dispatch,12),a:dest.nom,role:'agence'},{s:'Reçu par Livreur',t:add(dispatch,14),a:driver,role:'livreur'},{s:outcome,t:delivery,a:driver,role:'livreur'}].filter(e=>e.t<=now);
 const status=stages[stages.length-1]!.s;
 await tx.colis.create({data:{id,codeSuivi:code,destinataire:person(),telephone:phone(),clientName:c.nom,boutique:shop.name,status,ville:dest.city,prix:price,dateCreation:iso(created),dateModification:iso(stages[stages.length-1]!.t),dateLivraison:status==='Livré'?iso(delivery):null,adresse:'Quartier '+pick(['Centre','Al Amal','Al Wifaq','Al Massira'])+', '+dest.city,natureProduit:pick(goods),agence:dest.nom,agenceRamassage:c.agency.nom,livreur:stages.some(e=>e.s==='Reçu par Livreur')?driver:null,createdAt:created,noResponseAttemptCount:status==='Injoignable'?1:0,dateReportee:status==='Reporté'?iso(add(delivery,24)):null,motifReport:status==='Reporté'?'Client indisponible':null}});
 await tx.parcelEvent.createMany({data:stages.map((e,k)=>({colisId:id,timestamp:iso(e.t),eventType:k?'STATUS_CHANGE':'CREATED',fromStatus:k?stages[k-1]!.s:null,toStatus:e.s,actorName:e.a,actorRole:e.role,channel:'web',createdAt:e.t}))});
 parcels.push({id,code,client:c.nom,shop:shop.name,source:c.agency.nom,dest:dest.nom,driver,collector,price,created,pickup,dispatch,delivery,outcome});
 }
 }
 const group=(items:Parcel[],key:(p:Parcel)=>string)=>{const m=new Map<string,Parcel[]>();for(const p of items){const k=key(p);if(!m.has(k))m.set(k,[]);m.get(k)!.push(p);}return [...m.values()];};
 let seq=0;const code=(kind:string)=>`${prefix}-${kind}-${++seq}`;const codes=(ps:Parcel[])=>JSON.stringify(ps.map(p=>p.code));
 for(const ps of group(parcels.filter(p=>p.pickup<=now),p=>day(p.pickup)+'|'+p.shop)){
 const p=ps[0]!,t=p.pickup,completed=add(t,1)<=now;await tx.bonRamassage.create({data:{code:code('BR'),clientName:p.client,agenceName:p.source,ramasseurName:p.collector,ville:network.find(a=>a.nom===p.source)!.city,adresse:'Quartier centre',telephone:phone(),colisCodes:codes(ps),status:completed?'Ramassé':'En attente',dateCreation:iso(t),dateRamassage:completed?iso(add(t,1)):null,createdAt:t}});}
 for(const ps of group(parcels.filter(p=>p.source!==p.dest&&p.dispatch<=now),p=>day(p.dispatch)+'|'+p.source+'|'+p.dest)){
 const p=ps[0]!,t=p.dispatch,received=add(t,12)<=now;await tx.expeditionAgence.create({data:{code:code('EXP'),agenceSource:p.source,agenceDest:p.dest,colisCodes:codes(ps),status:received?'Reçu':'Expédié',dateCreation:iso(t),dateExpedition:iso(t),dateReception:received?iso(add(t,12)):null,createdAt:t}});}
 for(const ps of group(parcels.filter(p=>add(p.dispatch,14)<=now),p=>day(add(p.dispatch,14))+'|'+p.driver)){
 const p=ps[0]!,t=add(p.dispatch,14),end=new Date(Math.max(...ps.map(x=>+x.delivery))),done=end<=now;await tx.livraisonLivreur.create({data:{code:code('BL'),livreurName:p.driver,agenceName:p.dest,colisCodes:codes(ps),status:done?'Terminé':'En cours',dateCreation:iso(t),dateLivraison:done?iso(end):null,totalCod:money(ps.filter(x=>x.outcome==='Livré'&&x.delivery<=now).reduce((s,x)=>s+x.price,0)),createdAt:t}});}
 const delivered=parcels.filter(p=>p.outcome==='Livré'&&add(p.delivery,24)<=now);
 for(const kind of ['client','agence','livreur'] as const){
 for(const ps of group(delivered,p=>day(add(p.delivery,24))+'|'+(kind==='client'?p.client:kind==='agence'?p.dest:p.driver))){
 const p=ps[0]!,t=new Date(Math.max(...ps.map(x=>+add(x.delivery,24)))),paid=add(t,72)<=now,brut=money(ps.reduce((s,x)=>s+x.price,0)),fee=ps.length*35,common={code:code('FAC-'+kind),colisCodes:codes(ps),status:paid?'Payée':'En attente',dateCreation:iso(t),datePaiement:paid?iso(add(t,72)):null,createdAt:t};
 if(kind==='client'){await tx.factureClient.create({data:{...common,clientName:p.client,totalBrut:brut,fraisLivraison:fee,totalNet:money(brut-fee)}});await tx.colis.updateMany({where:{id:{in:ps.map(x=>x.id)}},data:{etatFacturation:paid?'Payé':'Facturé'}});}
 else if(kind==='agence')await tx.factureAgence.create({data:{...common,agenceName:p.dest,totalCod:brut,commission:ps.length*10,totalNet:money(brut-ps.length*10)}});
 else await tx.factureLivreur.create({data:{...common,livreurName:p.driver,agenceName:p.dest,totalCod:brut,commission:ps.length*15,totalNet:money(brut-ps.length*15)}});
 }}
 for(const ps of group(parcels.filter(p=>p.outcome==='Refusé'&&add(p.delivery,24)<=now),p=>day(add(p.delivery,24))+'|'+p.client+'|'+p.dest)){
 const p=ps[0]!,t=new Date(Math.max(...ps.map(x=>+add(x.delivery,24))));await tx.retourColis.create({data:{code:code('RET'),type:'Client',clientName:p.client,agenceName:p.dest,colisCodes:codes(ps),status:'En cours',dateCreation:iso(t),motif:'Refus du destinataire',createdAt:t}});}
 for(const p of parcels.filter(p=>p.delivery<=now&&rnd()<.02)){await tx.reclamation.create({data:{code:code('REC'),clientName:p.client,colisCode:p.code,sujet:'Demande de vérification du colis',status:'Ouverte',dateCreation:iso(p.delivery),createdAt:p.delivery}});}
 for(let d=new Date(start);add(d,18)<=now;d=add(d,24)){for(const a of network){await tx.depense.create({data:{libelle:pick(['Carburant','Fournitures','Entretien véhicule']),categorie:'Exploitation',montant:int(50,450),date:iso(add(d,18)),agenceName:a.nom,auteur:a.nom,createdAt:add(d,18)}});}}
 for(const c of clients){await tx.clientAccount.update({where:{id:c.id},data:{boutiquesCount:c.shops.length,colisCount:parcels.filter(p=>p.client===c.nom).length}});for(const s of c.shops){await tx.boutique.update({where:{id:s.id},data:{colisCount:parcels.filter(p=>p.shop===s.name).length}});}}
 console.log(`Generated ${parcels.length} parcels across ${clients.length} clients`);
 },{timeout:600000,maxWait:10000});
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>db.$disconnect());
