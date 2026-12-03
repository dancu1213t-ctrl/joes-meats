'use strict';
const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const uid = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
const money = value => new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(value);
const seed = {
 settings:{rewardsBanner:'assets/rewards-banner.png',ticker:'Reserve for pickup  •  Earn points on completed orders  •  Ask us about your cut',rate:1,goal:100,discount:5,bonus:25,qr:'',logo:'assets/logo.png'},
 categories:['Beef','Pork','Poultry'],
 products:[
  {id:'ribeye',name:'Boneless Ribeye',category:'Beef',price:24.99,unit:'lb',image:'assets/ribeye.jpg',detail:'Rich marbling and a deep, buttery beef flavor. Bring it to a hot cast iron pan or grill for a crisp sear.',available:true},
  {id:'strip',name:'New York Strip',category:'Beef',price:19.99,unit:'lb',image:'assets/strip.jpg',detail:'A firm, tender steak with a bold beef flavor and a signature fat cap. Excellent grilled or pan-seared.',available:true},
  {id:'filet',name:'Filet Mignon',category:'Beef',price:29.99,unit:'lb',image:'assets/filet.jpg',detail:'A lean and exceptionally tender center cut. Sear the outside and finish gently for the best texture.',available:true},
  {id:'pork',name:'Bone-in Pork Chop',category:'Pork',price:8.49,unit:'lb',image:'assets/pork.jpg',detail:'A thick-cut chop with the bone left in for a juicy finish. Try it grilled with a brushed-on glaze.',available:true},
  {id:'chicken',name:'Chicken Thighs',category:'Poultry',price:5.49,unit:'lb',image:'assets/chicken.jpg',detail:'Juicy, skin-on thighs for crisp roasting, braising, or the grill.',available:true}
 ],
 offers:[
  {id:'weekend',label:'This week at Joe’s',title:'Ribeye for the grill',copy:'Choose your cuts and send us a pickup request. We’ll confirm what’s available.',cta:'Shop the cuts',route:'shop',image:'assets/hero.jpg'},
  {id:'club',label:'Joe’s Meats rewards',title:'Pickup orders earn points',copy:'Get welcome points when you join. Use your balance for a discount on a future pickup.',cta:'See rewards',route:'rewards',image:'assets/ribeye.jpg'},
  {id:'favorite',label:'Butcher’s pick',title:'Meet the boneless ribeye',copy:'A well-marbled cut for the grill or a hot cast-iron pan. Order by the pound.',cta:'View ribeye',route:'product/ribeye',image:'assets/hero.jpg'}
 ],
 members:[],orders:[],campaigns:[],cart:{},memberId:null
};
const key='joes-meats-demo-v1';
let state;
try {state=JSON.parse(localStorage.getItem(key)) || structuredClone(seed)} catch {state=structuredClone(seed)}
const originalCopy = {"Hand-cut favorites  •  Earn points on pickup orders  •  Join the Joe’s Meats club":"Reserve for pickup  •  Earn points on completed orders  •  Ask us about your cut","From the butcher’s counter":"This week at Joe’s","Great cuts.\nBetter weekends.":"Ribeye for the grill","Find your next grill favorite, reserve it for pickup, and earn points with every completed order.":"Choose your cuts and send us a pickup request. We’ll confirm what’s available.","Good taste\npays off.":"Pickup orders earn points","Join the club, rack up points, and put them toward your next pickup.":"Get welcome points when you join. Use your balance for a discount on a future pickup.","Make it\na ribeye night.":"Meet the boneless ribeye","Rich marbling and full beef flavor. Pick up a steak worth firing up the grill for.":"A well-marbled cut for the grill or a hot cast-iron pan. Order by the pound."};
if (Object.hasOwn(originalCopy, state.settings.ticker)) state.settings.ticker = originalCopy[state.settings.ticker];
for (const offer of state.offers) for (const field of ["label","title","copy"]) {
 if (Object.hasOwn(originalCopy, offer[field])) offer[field] = originalCopy[offer[field]];
}
const defaultBanners={weekend:['assets/hero.jpg','assets/grill-banner.png'],club:['assets/ribeye.jpg','assets/club-banner.png'],favorite:['assets/hero.jpg','assets/ribeye-banner.png']};
state.settings.rewardsBanner ||= seed.settings.rewardsBanner;
if(state.settings.logo==='assets/logo.jpg')state.settings.logo=seed.settings.logo;
for(const offer of state.offers){
 const images=defaultBanners[offer.id];
 if(images&&offer.image===images[0])offer.image=images[1];
}
const stores={'belize-city':'Belize City','san-pedro':'San Pedro'};
const defaultStore='belize-city';
const validStore=id=>Object.hasOwn(stores,id)?id:null;
const storeFromUrl=url=>validStore(new URL(url).searchParams.get('store'));
const scannedStore=storeFromUrl(location.href||'https://demo.invalid/');
const referralId=new URL(location.href||'https://demo.invalid/').searchParams.get('ref');
if(scannedStore)state.activeStore=scannedStore;
const orderStore=()=>scannedStore||validStore(state.activeStore)||validStore(member()?.store)||defaultStore;
const storeName=id=>stores[validStore(id)||defaultStore];
const deliveryFee=4;
let adminOrderStore=scannedStore||'', adminProductId='', adminProductQuery='', adminProductCategory='';
let inboxOpen=false, selectedOffer='', redeemSelected=false, search='', category='All cuts', slide=0, adminTab='Catalog', installPrompt, paused=matchMedia('(prefers-reduced-motion: reduce)').matches, timer;
const phoneKey=value=>String(value||'').replace(/\D/g,'');
const member=()=>state.members.find(item=>item.id===state.memberId);
const product=id=>state.products.find(item=>item.id===id);
const cart=()=>Object.entries(state.cart).map(([id,quantity])=>({item:product(id),quantity})).filter(row=>row.item?.available && row.quantity>0);
const hasPromo=item=>Number.isFinite(item.promoPrice)&&item.promoPrice>=0&&item.promoPrice<item.price;
const salePrice=item=>hasPromo(item)?item.promoPrice:item.price;
const lineCents=(price,quantity)=>Math.round(Math.round(price*100)*quantity);
const total=()=>cart().reduce((sum,row)=>sum+lineCents(salePrice(row.item),row.quantity),0)/100;
function productLabels(item){
 return (hasPromo(item)||item.label)?'<div class="product-labels">'+(hasPromo(item)?'<span class="product-label promo">Promo</span>':'')+(item.label?'<span class="product-label">'+esc(item.label)+'</span>':'')+'</div>':'';
}
function productPrice(item,showSavings=true){
 const unit=' <small>/ '+esc(item.unit)+'</small>';
 if(!hasPromo(item))return '<span class="price">'+money(item.price)+unit+'</span>';
 const saved=(Math.round(item.price*100)-Math.round(item.promoPrice*100))/100;
 const percent=Math.round(saved/item.price*100);
 return '<div class="promo-price"><del>Was '+money(item.price)+'</del><span class="price">Now '+money(item.promoPrice)+unit+'</span>'
  +(showSavings?'<span class="promo-saving">Save '+money(saved)+(percent>0?' · '+percent+'% off':'')+'</span>':'')+'</div>';
}
const persist=()=>localStorage.setItem(key,JSON.stringify(state));
const icons={
 home:'M3 10l9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z',shop:'M4 10v11h16V10M3 10l2-7h14l2 7M3 10c0 4 6 4 6 0 0 4 6 4 6 0 0 4 6 4 6 0M9 21v-6h6v6',rewards:'M3 9h18v4H3zM5 13v8h14v-8M12 9v12m0-12H8a3 3 0 1 1 3-3zm0 0h4a3 3 0 1 0-3-3z',cart:'M3 4h2l3 11h10l3-8H6m3 13h.01m9 0h.01',account:'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0'
};
const icon=id=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[id]+'"/></svg>';
function notify(message){$('notice').textContent=message;clearTimeout(timer);timer=setTimeout(()=>$('notice').textContent='',3400);}
function route(){return location.hash.slice(1)||'home'}
function ticker(){
 const line=esc(state.settings.ticker||seed.settings.ticker)+' &nbsp; • &nbsp; ';
 const group=Array(4).fill('<span>'+line+'</span>').join('');
 return '<div class="ticker" aria-label="'+esc(state.settings.ticker)+'"><div aria-hidden="true">'+group+group+'</div></div>';
}
function section(label,title,copy,content){return '<div class="wrap section"><p class="eyebrow">'+label+'</p><h1>'+title+'</h1>'+(copy?'<p class="sub">'+copy+'</p>':'<div class="pad-top"></div>')+content+'</div>';}
function render(animate=false){
 $('app').className=animate?'entering':'';
 const [page,id]=route().split('/');
 const routes={home,shop,product:()=>detail(id),rewards,cart:cartPage,account:()=>account(id),feedback:()=>feedbackPage(id),join,admin};
 $('app').innerHTML=ticker()+(routes[page]||home)();
 const count=cart().reduce((sum,row)=>sum+Math.ceil(row.quantity),0);
 $('logo').src=state.settings.logo;
 renderInbox();
 $('nav').innerHTML=Object.entries({home:'Home',shop:'Shop',rewards:'Rewards',cart:'Cart',account:'Account'}).map(([id,label])=>{
  const active=page===id||(id==='shop'&&page==='product')||(id==='account'&&page==='join');
  const cartIcon='<span class="cart-nav-icon">'+icon('cart')+(count?'<span class="cart-count" aria-hidden="true">'+count+'</span>':'')+'</span>';
  const current=active?'class="active" aria-current="page"':'';
  const cartAttributes=id==='cart'?'id="nav-cart" aria-label="Cart'+(count?', '+count+(count===1?' item':' items'):'')+'"':'';
  return '<a href="#'+id+'" '+current+' '+cartAttributes+'>'+(id==='cart'?cartIcon:icon(id))+'<span>'+label+'</span></a>';
 }).join('');
 if(page==='admin'&&adminTab==='QR & Install')drawQR();
}
function next(change){slide=(slide+change+state.offers.length)%state.offers.length;const el=$('offer');if(el)el.outerHTML=hero();}
function hero(){
 const offer=state.offers[slide]||state.offers[0];
 if(!offer)return '';
 const dots=state.offers.map((item,index)=>'<button class="dot '+(index===slide?'active':'')+'" data-action="slide" data-value="'+index+'" aria-label="Offer '+(index+1)+'" aria-pressed="'+(index===slide)+'"></button>').join('');
 return '<section class="wrap hero offer-art" id="offer" aria-label="Featured offers"><a class="offer-link" href="#'+esc(offer.route)+'" aria-label="'+esc(offer.cta+': '+offer.title)+'"><img width="1600" height="640" alt="'+esc(offer.title+(offer.copy?' — '+offer.copy:''))+'" src="'+esc(offer.image)+'"></a><div class="controls">'+dots+'<button class="pause" data-action="pause">'+(paused?'Play':'Pause')+'</button></div></section>';
}
function chips(){return '<div class="chips" aria-label="Cut categories">'+['All cuts',...state.categories].map(label=>'<button class="chip '+(label===category?'active':'')+'" data-action="category" data-value="'+esc(label)+'" aria-pressed="'+(label===category)+'">'+esc(label)+'</button>').join('')+'</div>';}
function cards(list){
 if(!list.length)return '<p class="empty">No cuts to show right now.</p>';
 return '<div class="grid">'+list.map(item=>'<article class="card"><a class="card-media" href="#product/'+item.id+'"><img loading="lazy" src="'+esc(item.image)+'" alt="'+esc(item.name)+'"></a><div class="card-body"><p class="tag">'+esc(item.category)+'</p>'+productLabels(item)+'<h3><a href="#product/'+item.id+'">'+esc(item.name)+'</a></h3><div class="card-bottom">'+productPrice(item)+'<button class="add" data-action="add" data-value="'+item.id+'" aria-label="Add '+esc(item.name)+' to cart">+</button></div></div></article>').join('')+'</div>';
}
function availableCuts(){return state.products.filter(item=>item.available);}
function matchingCuts(){
 const query=search.trim().toLowerCase();
 return availableCuts().filter(item=>(category==='All cuts'||category===item.category)
  &&(!query||(item.name+' '+item.category+' '+item.detail).toLowerCase().includes(query)));
}
function catalog(){
 return '<label class="catalog-search">Find a cut<input id="catalog-search" type="search" placeholder="Search ribeye, pork, chicken…" value="'+esc(search)+'"></label>'+chips()+'<div id="catalog-results">'+cards(matchingCuts())+'</div>';
}
function bouncingTitle(title,element){
 let index=0;
 const split=typeof Intl.Segmenter==='function'?new Intl.Segmenter(undefined,{granularity:'grapheme'}):null;
 const words=title.trim().split(/\s+/).map(word=>{
  const letters=split?Array.from(split.segment(word),part=>part.segment):Array.from(word);
  return '<span class="bounce-word">'+letters.map(letter=>'<span class="bounce-letter" style="--letter-delay:'+index++*55+'ms">'+esc(letter)+'</span>').join('')+'</span>';
 }).join('<wbr>');
 return '<'+element+' class="animated-title" aria-label="'+esc(title)+'"><span aria-hidden="true">'+words+'</span></'+element+'>';
}
function home(){return hero()+'<div class="wrap"><div class="heading"><div>'+bouncingTitle('At the counter','h2')+'</div><a class="text-link" href="#shop">View all cuts</a></div>'+cards(availableCuts().slice(0,3))+'</div>';}
function shop(){return section('The butcher’s counter','Shop the cuts','Browse by category and reserve your favorites for pickup.',catalog());}
function isByWeight(item){return /^(lb|kg)$/i.test(item.unit.trim());}
function detail(id){
 const item=product(id);
 if(!item?.available)return section('The butcher’s counter','Cut unavailable','','<a class="btn" href="#shop">Browse available cuts</a>');
 const sizes=isByWeight(item)?'<fieldset class="cut-sizes"><legend>Select weight</legend><div class="cut-options">'+[0.5,1,2].map(size=>'<label><input type="radio" name="size" value="'+size+'" '+(size===1?'checked':'')+'><span>'+size+' '+esc(item.unit)+'</span></label>').join('')+'</div></fieldset>':'';
 return '<article class="wrap cut-page"><div class="cut-photo"><img src="'+esc(item.image)+'" alt="'+esc(item.name)+'"><a class="cut-back" href="#shop">Back to Shop</a></div>'
  +'<div class="cut-info"><p class="eyebrow">'+esc(item.category)+'</p>'+productLabels(item)+'<h1>'+esc(item.name)+'</h1>'+productPrice(item)
  +'<form class="cut-order stack" data-form="addCut" data-id="'+esc(item.id)+'">'+sizes
  +'<div><label for="cut-quantity">Quantity</label><div class="cut-quantity"><button type="button" data-action="cutQuantity" data-value="-1" aria-label="Decrease quantity">−</button><input id="cut-quantity" type="number" name="quantity" min="1" max="99" step="1" value="1" required><button type="button" data-action="cutQuantity" data-value="1" aria-label="Increase quantity">+</button></div></div>'
  +'<button class="btn cut-add">'+icon('cart')+' Add to Cart <span id="cut-estimate">'+money(salePrice(item))+'</span></button></form>'
  +'<section class="cut-description"><h2>About this cut</h2><p class="sub">'+esc(item.detail)+'</p>'+(isByWeight(item)?'<p class="muted">The shop confirms final weight and pricing.</p>':'')+'</section></div></article>';
}
function refreshCutEstimate(form){
 const data=new FormData(form);
 const item=product(form.dataset.id);
 const qty=Number(data.get('quantity')||0);
 const size=Number(data.get('size')||1);
 if(item)$('cut-estimate').textContent=money(lineCents(salePrice(item),Math.max(0,qty)*size)/100);
}

const input=(label,name,value='',type='text',extra='')=>'<label>'+label+'<input type="'+type+'" name="'+name+'" value="'+esc(value)+'" '+extra+'></label>';
const area=(label,name,value='')=>'<label>'+label+'<textarea required name="'+name+'">'+esc(value)+'</textarea></label>';
const check=(label,name,value)=>'<label class="check"><input type="checkbox" name="'+name+'" '+(value?'checked':'')+'>'+label+'</label>';
function rewards(){
 const user=member(), s=state.settings;
 const history=user?.history||[];
 const header='<div class="wallet-heading"><p class="eyebrow">Joe’s Meats Club</p><h1>Your Rewards</h1></div>';
 const art='<figure class="rewards-art wallet-art"><img width="1600" height="640" src="'+esc(s.rewardsBanner)+'" alt="Joe’s Meats Club rewards banner"></figure>';
 if(!user){
  return '<div class="wrap section rewards-section">'+header
   +'<div class="panel stack wallet-guest"><h2>Start with a welcome offer</h2><p class="sub">'+money(retentionSettings().welcomeAmount)+' off one pickup or delivery order. Join the Club to get your offer.</p>'
   +(s.bonus?'<p class="muted">You’ll also receive '+s.bonus+' welcome points.</p>':'')
   +'<a class="btn" href="#join">Join the Club</a></div>'+art+'</div>';
 }
 const left=Math.max(0,s.goal-user.points);
 const progress='<progress max="'+s.goal+'" value="'+Math.max(0,Math.min(s.goal,user.points))+'" aria-label="Progress toward next points reward"></progress>';
 const balance='<div class="reward wallet-balance"><p class="wallet-brand">Joe’s Meats Club</p><div class="wallet-card-row"><div class="points">'+user.points+'</div><p class="eyebrow">Available points</p></div>'
  +'<div class="wallet-next"><strong>'+money(s.discount)+' points reward</strong>'+progress
  +'<p class="muted">'+(left?left+' more '+(left===1?'point':'points')+' to unlock':'Ready to use')+'</p>'
  +(left?'':'<a class="btn" href="#cart">Use at Checkout</a>')+'</div></div>';
 const activity='<details class="panel wallet-activity"><summary>Points history</summary><p class="muted">Earn '+s.rate+' '+(s.rate===1?'point':'points')+' per $1. Redeem '+s.goal+' points for '+money(s.discount)+' off.</p>'
  +(history.length?history.map(row=>'<div class="line row"><span>'+esc(row.label)+'</span><strong>'+(row.points>0?'+':'')+row.points+'</strong></div>').join(''):'<p class="muted">Your points activity will appear here.</p>')+'</details>';
 return '<div class="wrap section rewards-section">'+header+balance+memberPasses(user)+activity+art+'</div>';
}

function fulfillment(){return state.fulfillment==='delivery'?'delivery':'pickup';}
function activeCheckoutOffers(user){
 const now=demoNow();
 return rewardsFor(user).filter(pass=>!pass.redeemed&&pass.expires>now&&offerAmount(pass)>0);
}
function offerAmount(pass){
 if(Number.isFinite(pass.amount))return pass.amount;
 const amount=Number(String(pass.offer||'').match(/$([0-9]+(?:.[0-9]+)?)/)?.[1]);
 return Number.isFinite(amount)&&amount>0?amount:5;
}
function estimate(redeem,offerId=selectedOffer){
 const user=member(),subtotal=total();
 const pass=activeCheckoutOffers(user).find(item=>item.code===offerId);
 const offerDiscount=pass?Math.min(subtotal,offerAmount(pass)):0;
 const discount=redeem&&user?.points>=state.settings.goal?Math.min(Math.max(0,subtotal-offerDiscount),state.settings.discount):0;
 const fee=fulfillment()==='delivery'?deliveryFee:0;
 return {subtotal,discount,offerDiscount,pass,fee,total:Math.round((subtotal-discount-offerDiscount+fee)*100)/100};
}
function estimateMarkup(quote){
 return '<div class="row"><span>Items subtotal</span><strong>'+money(quote.subtotal)+'</strong></div>'
  +'<div class="row"><span>Delivery fee</span><strong>'+money(quote.fee)+'</strong></div>'
  +(quote.offerDiscount?'<div class="row"><span>Member offer</span><strong>−'+money(quote.offerDiscount)+'</strong></div>':'')
  +(quote.discount?'<div class="row"><span>Rewards discount</span><strong>−'+money(quote.discount)+'</strong></div>':'')
  +'<div class="row cart-estimate"><strong>Estimated total</strong><strong>'+money(quote.total)+'</strong></div>';
}
function cartPage(){
 const list=cart(), s=state.settings, user=member();
 const rows=list.map(({item,quantity})=>'<article class="cart-item"><a class="cart-thumb" tabindex="-1" aria-hidden="true" href="#product/'+item.id+'"><img src="'+esc(item.image)+'" alt=""></a><div><h3><a href="#product/'+item.id+'">'+esc(item.name)+'</a></h3><span class="muted">'+money(salePrice(item))+' / '+esc(item.unit)+(hasPromo(item)?' · Promo':'')+'</span><div class="qty" aria-label="Quantity"><button class="btn alt" data-action="minus" data-value="'+item.id+'" aria-label="Decrease '+esc(item.name)+'">−</button><span>'+quantity+'</span><button class="btn alt" data-action="add" data-value="'+item.id+'" aria-label="Increase '+esc(item.name)+'">+</button></div></div><div class="cart-line-total"><strong>'+money(lineCents(salePrice(item),quantity)/100)+'</strong><small>Line total</small></div></article>').join('');
 const title=bouncingTitle(user?'Your Cart: '+user.name:'Your Cart','h1');
 const open='<div class="wrap section">'+title;
 const close='</div>';
 if(!list.length)return open+'<div class="panel pad-top"><p class="sub">Your cart is empty.</p><a class="btn" href="#shop">Shop the cuts</a></div>'+close;
 const method=fulfillment(), delivered=method==='delivery';
 const choice=(id,label)=>'<button type="button" class="chip '+(method===id?'active':'')+'" data-action="fulfillment" data-value="'+id+'" aria-pressed="'+(method===id)+'">'+label+'</button>';
 const toggle='<div class="fulfillment-toggle" role="group" aria-label="Pickup or delivery">'+choice('pickup','Pickup')+choice('delivery','Delivery · '+money(deliveryFee))+'</div>';
 const address=delivered&&user?'<div class="delivery-address"><div><span class="muted">Delivery address</span><strong>'+esc(user.address)+'</strong></div><a class="text-link" href="#account/edit" aria-label="Edit delivery address">Edit</a></div>':'';
 const rewards=user?.points>=s.goal?check('Redeem '+s.goal+' points for '+money(Math.min(s.discount,total()))+' off items','redeem',redeemSelected):'';
 const availableOffers=activeCheckoutOffers(user);
 const offerChoice=availableOffers.length?'<label class="checkout-offer">One-time member offer<select name="checkoutOffer"><option value="">Choose an offer</option>'
  +availableOffers.map(pass=>'<option value="'+esc(pass.code)+'" '+(pass.code===selectedOffer?'selected':'')+'>'+esc((pass.type==='birthday'?'Birthday':'Welcome')+' offer · '+money(offerAmount(pass))+' off')+'</option>').join('')+'</select></label>':'';
 const submit=user?'<button class="btn">'+(delivered?'Request Delivery':'Request Preparation')+'</button>':'<a class="btn" href="#join">Join the Club to order</a>';
 return open+'<div class="split pad-top"><div class="panel cart-list">'+rows+'</div><form class="panel stack cart-summary" data-form="order"><h3>Order summary</h3><span class="store-label">Store: '+storeName(orderStore())+'</span>'
  +'<div id="cart-estimate" class="stack" aria-live="polite">'+estimateMarkup(estimate(redeemSelected))+'</div>'+offerChoice+rewards
  +'<p class="muted">The shop confirms availability and final pricing.</p>'+toggle+address+submit+'</form></div>'+close;
}
function avatar(user){
 const initials=user.name.trim().split(/\s+/).slice(0,2).map(word=>Array.from(word)[0]).join('').toUpperCase();
 return '<span class="account-avatar" aria-hidden="true">'+(user.avatar?'<img src="'+esc(user.avatar)+'" alt="">':esc(initials))+'</span>';
}
function profileForm(user,joining=false){
 const photo=user?'<div class="account-photo-fields"><div class="account-identity">'+avatar(user)+'<div><strong>Profile photo</strong><p class="muted">Optional</p></div></div><label>Upload a photo<input type="file" name="avatar" accept="image/png,image/jpeg,image/webp,image/gif"></label>'+(user.avatar?check('Remove current photo','removeAvatar',false):'')+'</div>':'';
 return '<form class="panel stack '+(user?'profile-editor':'')+'" data-form="profile">'+photo
  +(joining?'':'<h3>'+(user?'Your details':'Create your account')+'</h3>')
  +'<div class="form-grid">'+input('Full name','name',user?.name,'text','required autocomplete="name"')+input('Phone number','phone',user?.phone,'tel','required autocomplete="tel" inputmode="tel"')+input('Email address','email',user?.email,'email','required autocomplete="email"')+input('Street address','address',user?.address,'text','required autocomplete="street-address"')+'</div>'
  +birthdayInputs(user)+check('Email me offers from Joe’s Meats','emailOpt',user?.emailOpt)+check('Text me offers from Joe’s Meats','smsOpt',user?.smsOpt)
  +'<button class="btn">'+(user?'Save Profile':joining?'Join the Club':'Create demo account')+'</button></form>';
}
function account(subpage){
 const user=member();
 if(user&&subpage==='edit'){
  return '<div class="wrap section account-editor"><div class="account-heading"><a href="#account" class="text-link">Back to Account</a><h1 class="pad-top">Edit Profile</h1></div>'+profileForm(user)+'</div>';
 }
 const title='<div class="account-heading"><h1>Account</h1></div>';
 const tools='<div class="panel account-card"><h3>Settings</h3><div class="account-links"><a href="#admin">Admin dashboard</a>'+(user?'<button type="button" data-action="signout">Sign out</button>':'')+'</div></div>';
 if(!user){
  return '<div class="wrap section account-shell">'+title+'<div class="account-grid"><div class="stack"><article class="panel stack account-card"><h2>Joe’s Meats Club</h2><p class="muted">Join to earn rewards and place orders.</p><a class="btn" href="#join">Join the Club</a></article>'+demoSignin()+'</div><div class="stack">'+installPanel()+tools+'</div></div></div>';
 }
 const orders=state.orders.filter(row=>row.member===user.id).slice().reverse();
 const orderList=orders.length?'<ul class="account-orders">'+orders.map(order=>'<li><div><strong>'+esc(order.code)+'</strong><span class="muted">'+(order.fulfillment==='delivery'?'Delivery':'Pickup')+' · '+esc(order.status)+' · '+storeName(order.store)+'</span>'+(order.status==='Completed'?'<a class="text-link" href="#feedback/'+esc(order.id)+'">'+(order.feedback?'View feedback':'Rate this order')+'</a>':'')+'</div><strong>'+money(order.total)+'</strong></li>').join('')+'</ul>':'<p class="muted">Your pickup and delivery orders will appear here.</p>';
 const profile='<article class="panel stack account-card"><div class="account-identity">'+avatar(user)+'<div><h2>'+esc(user.name)+'</h2><p class="muted">Club member</p></div></div><div class="account-buttons"><a class="btn" href="#account/edit">Edit Profile</a><a class="btn alt" href="#rewards">'+user.points+' '+(user.points===1?'point':'points')+'</a></div></article>';
 return '<div class="wrap section account-shell">'+title+'<div class="account-grid"><div class="stack">'+profile+'<article class="panel account-card"><h3>Orders</h3>'+orderList+'</article></div><div class="stack">'+installPanel()+tools+'</div></div></div>';
}
function join(){
 const user=member();
 const signup=profileForm(undefined,true)+'<details class="panel join-return"><summary>Already a member? Sign in</summary>'+demoSignin()+'</details>';
 const welcome='<div class="panel stack"><p class="sub">You’re already a member, '+esc(user?.name||'')+'.</p><a class="btn" href="#rewards">View my rewards</a></div>';
 return '<div class="wrap section join-section"><h1>Join the Club</h1><span class="store-label pad-top">'+storeName(orderStore())+'</span><p class="sub">'+(user?'Your Joe’s Meats rewards are ready.':'Join to get '+money(retentionSettings().welcomeAmount)+' off one checkout within 14 days.')+'</p>'+(user?welcome:signup)+'</div>';
}
function installPanel(){return '<div class="panel stack"><h3>Add Joe’s Meats to your home screen</h3><p class="sub">On iPhone, open in Safari and choose Share, then Add to Home Screen. On Android, use your browser’s Install app or Add to home screen menu.</p><button type="button" class="btn alt" data-action="install">Install app</button></div>';}

function demoSignin(){return '<form class="panel stack" data-form="signin"><h3>Already a member?</h3><p class="muted">Use the number you signed up with on this browser.</p>'+input('Phone number','phone','','tel','required autocomplete="tel" inputmode="tel"')+fieldButton('Sign in')+'</form>';}
function imageFields(item){return input('Image URL or path','image',item.image,'text','required')+'<label>Upload a replacement<input type="file" name="photo" accept="image/*"></label>';}
const fieldButton=(text='Save changes')=>'<button class="btn">'+text+'</button>';
function imageValue(source){
 const value=String(source||'').trim();
 if(/^(https?:\/\/|assets\/|data:image\/(png|jpeg|webp|gif);base64,)/i.test(value))return value;
 throw new Error('Use an HTTP image URL, an assets path, or upload an image.');
}
function productEditor(item){
 const options=state.categories.map(name=>'<option value="'+esc(name)+'" '+(name===item.category?'selected':'')+'>'+esc(name)+'</option>').join('');
 const close='<button type="button" data-action="closeProduct">Close</button>';
 const remove=item.id?'<button type="button" class="admin-danger" data-action="deleteProduct" data-value="'+esc(item.id)+'">Delete product</button>':'';
 return '<form class="panel stack admin-editor" id="admin-product-editor" data-form="product" data-id="'+esc(item.id)+'">'
  +'<div class="admin-editor-head"><h3>'+(item.id?'Edit product':'Add a product')+'</h3>'+close+'</div>'
  +'<div class="form-grid">'+input('Product name','name',item.name,'text','required placeholder="e.g. Boneless Ribeye"')
  +'<label>Category<select name="category" required>'+options+'</select></label>'
  +input('Regular price / Was ($)','price',item.price,'number','required min="0" step="0.01" placeholder="0.00"')
  +input('Sold by','unit',item.unit,'text','required placeholder="lb, pack, or each"')+input('Promo price / Now ($)','promoPrice',item.promoPrice??'','number','min="0" step="0.01" placeholder="Optional"')+input('Product label','productLabel',item.label||'','text','maxlength="28" placeholder="Optional, e.g. Butcher’s Pick"')+'</div>'
  +area('Product description','detail',item.detail)
  +'<div class="admin-photo"><img id="admin-product-preview" src="'+esc(item.image)+'" alt="Product image preview"><div class="stack"><label>Product photo<input type="file" name="photo" accept="image/*" data-product-photo></label>'+input('Or use an image URL','image',item.image,'text','placeholder="https://…"')+'</div></div>'
  +check('Visible in the shop','available',item.available)
  +'<div class="actions">'+fieldButton(item.id?'Save Changes':'Add Product')+remove+'</div></form>';
}
function offerEditor(item){
 return '<form class="stack" data-form="offer" data-id="'+esc(item.id)+'"><div class="form-grid">'+input('Offer label','label',item.label,'text','required')+input('Link label for screen readers','cta',item.cta,'text','required')+input('Banner destination (shop, rewards, product/id)','route',item.route,'text','required')+imageFields(item)+'</div><p class="muted">Recommended size: 1600 × 640 px (5:2). PNG, JPEG, and WebP work well. Other proportions fit inside the frame with space around the image. Keep important text away from the rounded corners. The banner links to the destination.</p>'+input('Image description for screen readers','title',item.title,'text','required')+'<label>Additional image description<textarea name="copy">'+esc(item.copy)+'</textarea></label>'+'<div class="actions">'+fieldButton(item.id?'Save offer':'Add offer')+(item.id?'<button type="button" class="btn alt" data-action="deleteOffer" data-value="'+item.id+'">Delete offer</button>':'')+'</div></form>';
}
function admin(){
 const sections={
  Catalog:['Products','Add cuts and manage prices, availability, and categories.',adminCatalog],
  Offers:['Offers','Upload and arrange the banners shown on Home.',adminOffers],
  Orders:['Orders','Review pickup and delivery requests and award points when orders are complete.',adminOrders],
  Members:['Members','Review club members, their preferences, and points balances.',adminMembers],
  Campaigns:['Campaigns','Compose a demo promotion and review its send history.',adminCampaigns],
  Retention:['Retention','Manage welcome offers, birthday rewards, redemption and feedback.',adminRetention],
  Settings:['Settings','Update storefront branding and rewards rules.',adminSettings],
  'QR & Install':['QR & Install','Create the store signup QR and see installation options.',adminQR]
 };
 const [title,copy,view]=sections[adminTab]||sections.Catalog;
 const tabs=Object.keys(sections).map(name=>'<button type="button" data-action="adminTab" data-value="'+esc(name)+'" aria-pressed="'+(adminTab===name)+'">'+esc(name)+'</button>').join('');
 const primary=adminTab==='Catalog'?'<button class="btn" data-action="editProduct" data-value="new">+ Add Product</button>':'';
 return '<div class="wrap admin-shell"><div class="admin-header"><div><h1>Admin dashboard</h1><p class="sub">Demo workspace · Data is saved in this browser.</p></div><a class="btn alt" href="#home">View Storefront</a></div>'
  +'<div class="admin-layout"><aside class="admin-sidebar" aria-label="Admin sections">'+tabs+'</aside><div class="admin-workspace">'
  +'<div class="admin-section-head"><div><h2>'+title+'</h2><p class="muted">'+copy+'</p></div>'+primary+'</div>'+view()+'</div></div></div>';
}
function adminProductRows(){
 const query=adminProductQuery.trim().toLowerCase();
 const results=state.products.filter(item=>(!adminProductCategory||item.category===adminProductCategory)
  &&(!query||(item.name+' '+item.category).toLowerCase().includes(query)));
 if(!results.length)return '<p class="empty">No products match this search.</p>';
 return results.map(item=>'<button type="button" class="admin-product-row" data-action="editProduct" data-value="'+esc(item.id)+'" aria-pressed="'+(item.id===adminProductId)+'">'
  +'<img src="'+esc(item.image)+'" alt="" loading="lazy"><span><strong>'+esc(item.name)+'</strong><small>'+esc(item.category)+'</small></span>'
  +'<span class="admin-product-meta"><strong>'+money(salePrice(item))+'</strong><small>'+(hasPromo(item)?'Promo · ':'')+'per '+esc(item.unit)+'</small><span class="admin-status '+(item.available?'live':'')+'">'+(item.available?'Visible':'Hidden')+'</span></span></button>').join('');
}
function adminCategories(){
 return '<details class="panel admin-category-list"><summary>Manage categories</summary>'
  +state.categories.map(name=>'<form class="line row" data-form="rename" data-id="'+esc(name)+'"><input name="name" required aria-label="Category name" value="'+esc(name)+'">'+fieldButton('Rename')+'<button type="button" class="btn alt" data-action="deleteCategory" data-value="'+esc(name)+'" aria-label="Delete '+esc(name)+'">Delete</button></form>').join('')
  +'<form class="row pad-top" data-form="category"><input name="name" required aria-label="New category" placeholder="New category">'+fieldButton('Add Category')+'</form></details>';
}
function adminCatalog(){
 const empty={id:'',name:'',category:adminProductCategory||state.categories[0],price:'',unit:'lb',image:'assets/ribeye.jpg',detail:'',available:true};
 const item=adminProductId==='new'?empty:product(adminProductId);
 const options=state.categories.map(name=>'<option value="'+esc(name)+'" '+(name===adminProductCategory?'selected':'')+'>'+esc(name)+'</option>').join('');
 return '<div class="admin-catalog '+(item?'is-editing':'')+'"><section class="panel"><div class="admin-toolbar">'
  +'<label>Search products<input id="admin-product-search" type="search" placeholder="Search by name" value="'+esc(adminProductQuery)+'"></label>'
  +'<label>Category<select id="admin-product-category"><option value="">All categories</option>'+options+'</select></label></div>'
  +'<div id="admin-product-list" class="admin-product-list" aria-live="polite">'+adminProductRows()+'</div></section>'
  +(item?productEditor(item):'')+'</div>'+adminCategories();
}
function adminOffers(){
 return '<div class="split"><div class="stack">'+state.offers.map((item,index)=>'<details class="panel admin-offer"><summary>'+esc(item.label)+'</summary><img src="'+esc(item.image)+'" alt="">'+offerEditor(item)+'<div class="actions pad-top"><button class="btn alt" data-action="offerUp" data-value="'+index+'" '+(!index?'disabled':'')+'>Move earlier</button><button class="btn alt" data-action="offerDown" data-value="'+index+'" '+(index===state.offers.length-1?'disabled':'')+'>Move later</button></div></details>').join('')+'</div><details class="panel admin-offer"><summary>Add an offer</summary>'+offerEditor({id:'',route:'shop',image:'assets/grill-banner.png'})+'</details></div>';
}
function adminOrders(){
 const options=Object.entries(stores).map(([id,name])=>'<option value="'+id+'" '+(id===adminOrderStore?'selected':'')+'>'+name+'</option>').join('');
 const filter='<label class="admin-store-filter">Store<select id="admin-order-store"><option value="">All stores</option>'+options+'</select></label>';
 const orders=state.orders.filter(order=>!adminOrderStore||(validStore(order.store)||defaultStore)===adminOrderStore).slice().reverse();
 if(!orders.length)return filter+'<p class="empty">No order requests for this location yet.</p>';
 return filter+'<div class="admin-list-grid">'+orders.map(order=>'<article class="panel"><div class="row"><h3>'+esc(order.code)+'</h3><strong class="admin-status '+(order.status==='Completed'?'done':order.status==='Requested'?'pending':'')+'">'+esc(order.status)+'</strong></div><p class="sub">'+esc(state.members.find(user=>user.id===order.member)?.name)+' · '+storeName(order.store)+' · '+(order.fulfillment==='delivery'?'Delivery':'Pickup')+(order.address?' · '+esc(order.address):'')+'</p>'+order.items.map(row=>'<div class="line row"><span>'+row.quantity+' × '+esc(row.name)+'</span><span>'+money(lineCents(row.price,row.quantity)/100)+'</span></div>').join('')+(order.deliveryFee?'<div class="line row"><span>Delivery fee</span><span>'+money(order.deliveryFee)+'</span></div>':'')+'<p class="admin-order-total">Estimated total <strong>'+money(order.total)+'</strong>'+(order.discount||order.offerDiscount?' · '+money((order.discount||0)+(order.offerDiscount||0))+' rewards applied':'')+'</p><div class="actions">'+(order.status==='Requested'?'<button class="btn" data-action="confirmOrder" data-value="'+order.id+'">Confirm order</button>':'')+(order.status==='Confirmed'?'<button class="btn gold" data-action="completeOrder" data-value="'+order.id+'">Complete and award points</button>':'')+(['Requested','Confirmed'].includes(order.status)?'<button class="btn alt" data-action="cancelOrder" data-value="'+order.id+'">Cancel order</button>':'')+'</div></article>').join('')+'</div>';
}
function adminMembers(){
 if(!state.members.length)return '<p class="empty">Join the club to create your first demo member.</p>';
 return '<div class="admin-list-grid">'+state.members.map(user=>'<article class="panel"><div class="admin-member-head">'+avatar(user)+'<h3>'+esc(user.name)+'</h3></div><p class="sub break">'+esc(user.email)+' · '+esc(user.phone)+'<br>'+esc(user.address)+'</p><p class="muted">Email offers '+(user.emailOpt?'on':'off')+' · SMS offers '+(user.smsOpt?'on':'off')+'</p><p><strong>'+user.points+' points</strong></p><form class="actions" data-form="points" data-id="'+user.id+'">'+input('Points adjustment','points','','number','step="1" required')+'<div style="align-self:end">'+fieldButton('Apply adjustment')+'</div></form></article>').join('')+'</div>';
}
function adminCampaigns(){
 const emailCount=state.members.filter(user=>user.emailOpt).length, smsCount=state.members.filter(user=>user.smsOpt).length;
 return '<div class="split"><form class="panel stack" data-form="campaign"><h3>Compose a promotion</h3><p class="sub">Simulate a send to members who opted in. Delivery is recorded here for the demo.</p>'+check('Email · '+emailCount+' subscribers','email',true)+check('SMS · '+smsCount+' subscribers','sms',true)+input('Campaign name / email subject','subject','','text','required')+area('Message','message')+fieldButton('Simulate promotion')+'</form><div class="panel"><h3>Campaign history</h3>'+(state.campaigns.length?state.campaigns.slice().reverse().map(item=>'<div class="line"><strong>'+esc(item.subject)+'</strong><p class="muted">'+esc(item.message)+'</p><p class="muted">Simulated · '+item.email+' email · '+item.sms+' SMS · '+esc(new Date(item.date).toLocaleDateString())+'</p></div>').join(''):'<p class="muted">Send a test campaign to see it here.</p>')+'</div></div><div class="pad-top">'+liveCampaignPanel()+'</div>';
}
function adminSettings(){
 const s=state.settings;
 return '<form class="panel stack" data-form="settings"><fieldset class="admin-setting-group stack"><legend>Storefront branding</legend>'+input('Scrolling text','ticker',s.ticker,'text','required maxlength="160"')+imageFields({image:s.logo})+input('Rewards banner URL or path','rewardsBanner',s.rewardsBanner,'text','required')+'<label>Upload rewards banner (1600 × 640 px)<input name="rewardsPhoto" type="file" accept="image/*"></label></fieldset><fieldset class="admin-setting-group"><legend>Rewards rules</legend><div class="form-grid">'+input('Points per dollar','rate',s.rate,'number','required min="1" step="1"')+input('Welcome points','bonus',s.bonus,'number','required min="0" step="1"')+input('Points per redemption','goal',s.goal,'number','required min="1" step="1"')+input('Redemption value ($)','discount',s.discount,'number','required min="0.01" step="0.01"')+'</div></fieldset>'+fieldButton()+'</form>';
}
function adminQR(){
 return '<div class="stack"><div class="panel stack"><h3>Branch signup codes</h3><p class="sub">Put each QR code at its matching shop. The scan opens Join the Club in this app with that branch selected. The customer signs up or signs in from there.</p><div id="qr-result"></div></div>'+installPanel()+'</div>';
}
function branchSignupUrl(value,id,redirect=false){
 const url=new URL(value);
 if(redirect)return new URL('/join/'+id,url.origin).href;
 url.search='';
 url.searchParams.set('store',id);
 url.hash='join';
 return url.href;
}
function drawQR(){
 const current=new URL(location.href||'file:///Joes-Meats-Demo.html');
 const downloadable=current.protocol==='https:'&&!['localhost','127.0.0.1','[::1]'].includes(current.hostname);
 const source=messagingConfig?.branchRedirects&&messagingConfig.publicOrigin?messagingConfig.publicOrigin:current.href;
 const redirect=Boolean(messagingConfig?.branchRedirects);
 const cards=Object.entries(stores).map(([id,name])=>{
  const href=branchSignupUrl(source,id,redirect);
  const data=downloadable?signupQR(href):null;
  return '<article class="panel"><h3>'+name+'</h3>'
   +(data?'<img class="qr" alt="'+name+' signup QR code" src="'+data+'">':'<p class="muted">'+(downloadable?'Use the signup link until a shorter app address is available.':'Try this branch’s signup in the local preview.')+'</p>')
   +'<div class="actions">'+(data?'<a class="btn alt" href="'+data+'" download="joes-meats-'+id+'-signup.png">Download QR</a>':'')
   +'<a class="btn '+(data?'alt':'')+'" href="'+esc(href)+'">'+(downloadable?'Open signup':'Preview signup')+'</a></div></article>';
 });
 $('qr-result').innerHTML=(downloadable?'':'<p class="muted">Printable codes appear automatically when this app has a public HTTPS address.</p>')+'<div class="split store-qr-grid">'+cards.join('')+'</div>';
}

async function readImage(file,source,maxSize=1000){
 if(!file?.size)return imageValue(source);
 if(!file.type.startsWith('image/'))throw new Error('Choose an image file.');
 const image=await createImageBitmap(file);
 try {
  const canvas=document.createElement('canvas'), scale=Math.min(1,maxSize/Math.max(image.width,image.height));
  canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
  canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
  return canvas.toDataURL('image/webp',.8);
 } finally {image.close();}
}
function updateItem(list,id,item){
 if(id){const index=list.findIndex(row=>row.id===id);if(index>=0)list[index]={id,...item};}
 else {id=uid();list.push({id,...item});}
 return id;
}
let messagingConfig=null;
const hostedMessaging=()=>['https:','http:'].includes(location.protocol);
async function messagingRequest(path,body,token=''){
 const headers={};
 if(body)headers['Content-Type']='application/json';
 if(token)headers.Authorization='Bearer '+token;
 const response=await fetch('/api/messaging/'+path,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(12000)});
 const result=await response.json();
 if(!response.ok)throw new Error(result.error||'The messaging service is unavailable.');
 return result;
}
async function discoverMessaging(){
 if(!hostedMessaging())return null;
 if(messagingConfig)return messagingConfig;
 try{return messagingConfig=await messagingRequest('config');}catch{return null;}
}
async function syncMemberMessaging(user){
 const config=await discoverMessaging();
 if(!user||!config||!globalThis.crypto?.randomUUID)return null;
 if(!user.messagingKey){user.messagingKey=crypto.randomUUID();persist();}
 const response=await messagingRequest('join',{key:user.messagingKey,name:user.name,email:user.email,phone:user.phone,store:user.store||orderStore(),smsOpt:user.smsOpt===true});
 user.messagingPending=false;
 user.welcomeEmail=response.welcome;
 persist();
 return response;
}
function queueMemberMessaging(user){
 if(!user||!hostedMessaging())return;
 user.messagingPending=true;
 try{persist();}catch{return;}
 syncMemberMessaging(user).catch(()=>{
  if(member()?.id===user.id)notify('Messaging is pending. Reopen the app to retry.');
 });
}
function pushKeyBytes(value){
 const padded=(value+'='.repeat((4-value.length%4)%4)).replace(/-/g,'+').replace(/_/g,'/');
 return Uint8Array.from(atob(padded),letter=>letter.charCodeAt(0));
}
async function changeHostedPush(enabled){
 const config=messagingConfig;
 if(!config?.push||!member())return false;
 const user=member();
 const permission=enabled&&Notification.permission!=='granted'?await Notification.requestPermission():Notification.permission;
 if(enabled&&permission!=='granted'){renderInbox();notify('Push notifications weren’t enabled.');return true;}
 const registration=await navigator.serviceWorker.getRegistration();
 if(!registration?.active||!registration.pushManager)throw new Error('Open the installed app or refresh before enabling push.');
 const existing=await registration.pushManager.getSubscription();
 if(enabled){
  await syncMemberMessaging(user);
  const subscription=existing||await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:pushKeyBytes(config.pushPublicKey)});
  await messagingRequest('subscribe',{key:user.messagingKey,subscription:subscription.toJSON()});
  user.pushEnabled=true;
 }else{
  if(existing){
   await messagingRequest('unsubscribe',{key:user.messagingKey,endpoint:existing.endpoint});
   await existing.unsubscribe();
  }
  user.pushEnabled=false;
 }
 commit(enabled?'Push notifications enabled.':'Push notifications turned off.');
 return true;
}
function liveCampaignPanel(){
 const config=messagingConfig;
 if(!config?.liveCampaigns)return '<div class="panel"><h3>Live offers</h3><p class="muted">Live SMS and push are available when the messaging server is configured.</p></div>';
 const branches=Object.entries(stores).map(([id,name])=>'<option value="'+id+'">'+name+'</option>').join('');
 return '<form class="panel stack" data-form="liveCampaign"><h3>Send a live offer</h3><p class="muted">Only opted-in phone numbers and subscribed devices receive offers.</p>'
  +input('Offer title','title','','text','required maxlength="70"')+area('Message','body')
  +'<label>Store<select name="store"><option value="">Both stores</option>'+branches+'</select></label>'
  +(config.sms?check('Send SMS','sms',false):'<p class="muted">SMS provider setup is pending.</p>')
  +(config.push?check('Send push notifications','push',false):'<p class="muted">Push provider setup is pending.</p>')
  +'<label>Messaging staff token<input type="password" name="staffToken" required autocomplete="off"></label>'
  +fieldButton('Queue Live Offer')+'<button class="btn alt" type="button" data-action="messagingStatus">Check Delivery Status</button><div id="messaging-status" aria-live="polite"></div></form>';
}

function renderInbox(){
 const user=member();
 const consumed=new Set(rewardsFor(user).filter(pass=>pass.redeemed).map(pass=>pass.code));
 const entries=(user?.inbox||[]).filter(item=>!consumed.has(item.offerId)&&![...consumed].some(code=>item.body.includes(code)));
 $('points-count').textContent=user?user.points:'—';
 $('bell-dot').hidden=!entries.some(item=>!item.read);
 const button=$('notifications-button');
 button.setAttribute('aria-expanded',String(inboxOpen));
 $('notification-panel').className='inbox'+(inboxOpen?' is-open':'');
 $('notification-panel').inert=!inboxOpen;
 if(!inboxOpen)return;
 $('notification-messages').innerHTML=entries.length
  ?'<ul class="inbox-list">'+entries.map(item=>'<li><strong>'+esc(item.title)+'</strong><p>'+esc(item.body.replace(/ · Code (?:JOIN|BDAY)-[A-Z0-9]+/g,''))+'</p>'+(item.link?'<a class="text-link" href="'+esc(item.link)+'">'+(item.link.startsWith('#feedback/')?'Rate order':item.link==='#cart'?'Open cart':'View offer')+'</a>':'')+'</li>').join('')+'</ul>'
  :'<p class="inbox-empty">'+(user?'You’re all caught up. Order updates will appear here.':'Join the Club to see your rewards and order updates here.')+'</p>';
 const permission=globalThis.Notification?.permission;
 if(messagingConfig?.push&&permission&&permission!=='denied'&&user){
  $('notification-controls').innerHTML=user.pushEnabled&&permission==='granted'
   ?'<button class="btn alt" type="button" data-action="disableAlerts">Turn off offer notifications</button>'
   :'<button class="btn" type="button" data-action="enableAlerts">Enable offer notifications</button><p>Receive Joe’s Meats offers on this device when the app is closed.</p>';
  return;
 }
 $('notification-controls').innerHTML=permission==='denied'
  ?'<p>Browser alerts are blocked. You can enable them in your browser’s site settings.</p>'
  :!permission?'<p>Messages are available here. Browser alerts require a supported browser and a hosted app.</p>'
  :state.browserAlerts&&permission==='granted'?'<button class="btn alt" type="button" data-action="disableAlerts">Turn off browser alerts</button>'
  :'<button class="btn" type="button" data-action="enableAlerts">Enable notifications</button>';
}
function setInbox(open,restoreFocus=false){
 inboxOpen=open;
 if(open){
  const unread=member()?.inbox?.filter(item=>!item.read)||[];
  if(unread.length){
   unread.forEach(item=>{item.read=true;});
   try{persist();}catch{unread.forEach(item=>{item.read=false;});}
  }
 }
 renderInbox();
 if(restoreFocus)$('notifications-button').focus();
}
async function changeAlerts(enabled){
 try{if(globalThis.Notification&&await changeHostedPush(enabled))return;}catch(error){notify(error.message);return;}
 if(!enabled){state.browserAlerts=false;commit('Browser alerts turned off.');return;}
 if(!globalThis.Notification){notify('Browser alerts are unavailable in this preview.');return;}
 try{
  const permission=Notification.permission==='granted'?'granted':await Notification.requestPermission();
  if(permission==='granted'){state.browserAlerts=true;commit('Browser alerts enabled.');}
  else{renderInbox();notify('Browser alerts weren’t enabled.');}
 }catch{notify('Browser alerts are unavailable in this preview.');}
}
function addMessage(user,title,body,link=''){
 if(!user)return;
 const entry={title,body,link,read:false};
 user.inbox=[entry,...(user.inbox||[])].slice(0,30);
 if(user.id!==state.memberId||!state.browserAlerts||globalThis.Notification?.permission!=='granted')return;
 queueMicrotask(async ()=>{
  if(!member()?.inbox?.includes(entry))return;
  try{
   const registration=await navigator.serviceWorker?.getRegistration();
   if(registration)await registration.showNotification(title,{body});
   else new Notification(title,{body});
  }catch{ /* The in-app message is available if the platform cannot display an alert. */ }
 });
}
const dayMs=86400000;
const retentionDefaults={welcomeOffer:'Welcome discount',birthdayOffer:'Birthday discount',welcomeAmount:5,birthdayAmount:5,belizeCityReview:'',sanPedroReview:''};
const retentionSettings=()=>({...retentionDefaults,...state.retention});
const demoNow=()=>Date.now()+(state.retentionDays||0)*dayMs;
const firstName=user=>user.name.trim().split(/\s+/)[0];
const rewardsFor=user=>user?.passes||[];
const displayDate=time=>new Intl.DateTimeFormat('en',{dateStyle:'medium',timeZone:'America/Belize'}).format(time);
function addPass(user,type,now,expires,offer){
 const code=(type==='welcome'?'JOIN-':'BDAY-')+uid().replace(/[^a-z0-9]/gi,'').slice(-10).toUpperCase();
 const config=retentionSettings(), amount=type==='birthday'?config.birthdayAmount:config.welcomeAmount;
 const pass={code,type,store:validStore(user.store)||orderStore(),offer,amount,issued:now,expires};
 user.passes=[pass,...rewardsFor(user)];
 return pass;
}
function notePass(user,title,pass){
 addMessage(user,title,money(offerAmount(pass))+' off your cart for pickup or delivery. Use this offer by '+displayDate(pass.expires)+'.','#cart');
 user.inbox[0].offerId=pass.code;
}
function birthdayInputs(user){
 const months=['January','February','March','April','May','June','July','August','September','October','November','December'];
 const options=(values,selected)=>values.map(([value,label])=>'<option value="'+value+'" '+(Number(selected)===value?'selected':'')+'>'+label+'</option>').join('');
 return '<fieldset class="birthday-fields"><legend>Birthday offers (optional)</legend><div class="form-grid"><label>Birth month<select name="birthdayMonth"><option value="">Month</option>'+options(months.map((name,index)=>[index+1,name]),user?.birthday?.month)+'</select></label><label>Birth day<select name="birthdayDay"><option value="">Day</option>'+options(Array.from({length:31},(_,index)=>[index+1,index+1]),user?.birthday?.day)+'</select></label></div>'+check('Send me birthday offers','birthdayOpt',user?.birthdayOpt)+'</fieldset>';
}
function birthdayFrom(month,day){
 if(!month&&!day)return null;
 const date=new Date(Date.UTC(2000,month-1,day));
 if(!month||!day||date.getUTCMonth()!==month-1||date.getUTCDate()!==day)throw new Error('Choose a valid birthday month and day, or leave both blank.');
 return {month,day};
}
function birthdayWindow(user,now){
 if(!user.birthdayOpt||!user.birthday)return null;
 const {month,day}=user.birthday;
 const year=new Date(now-6*3600000).getUTCFullYear();
 for(const candidate of [year,year+1]){
  const date=new Date(Date.UTC(candidate,month-1,day,6));
  const start=date.getTime();
  if(date.getUTCMonth()!==month-1||date.getUTCDate()!==day)continue;
  if(now>=start-7*dayMs&&now<start+dayMs)return {year:candidate,expires:start+7*dayMs};
 }
 return null;
}
function processRetention(now=demoNow()){
 let changed=false;
 const config=retentionSettings();
 for(const user of state.members){
  const welcome=rewardsFor(user).find(pass=>pass.type==='welcome');
  const visit=user.firstCompletedAt||welcome?.issued;
  if(welcome&&visit&&!welcome.redeemed&&!welcome.reminded&&now>=visit+7*dayMs&&now<welcome.expires){
   welcome.reminded=true;
   notePass(user,'Your welcome offer is still available',welcome);
   changed=true;
  }
  const birthday=birthdayWindow(user,now);
  if(birthday&&user.birthdayRewardYear!==birthday.year&&config.birthdayOffer){
   user.birthdayRewardYear=birthday.year;
   notePass(user,'A birthday offer from Joe’s Meats',addPass(user,'birthday',now,birthday.expires,config.birthdayOffer));
   changed=true;
  }
 }
 return changed;
}
function referralURL(user){
 const url=new URL(location.href||'https://demo.invalid/');
 url.searchParams.set('store',orderStore());
 url.searchParams.set('ref',user.id);
 url.hash='join';
 return url.href;
}
function memberPasses(user){
 const active=activeCheckoutOffers(user);
 const share=referralURL(user);
 const count=state.members.filter(other=>other.referredBy===user.id).length;
 const tiles=active.map(pass=>'<article class="panel perk-card"><div class="row"><h3>'+(pass.type==='welcome'?'Welcome offer':'Birthday offer')+'</h3><span class="store-label">One use</span></div>'
  +'<p><strong>'+money(offerAmount(pass))+' off</strong> · Pickup or delivery</p><p class="muted">Expires '+displayDate(pass.expires)+'</p>'
  +'<a class="text-link" href="#cart">Apply at checkout</a></article>').join('');
 return '<section class="wallet-offers"><h2>Available offers</h2>'+(tiles?'<div class="perk-grid">'+tiles+'</div>':'<p class="muted">You have no active offers.</p>')+'</section>'
  +'<details class="panel wallet-activity"><summary>Bring a friend</summary><p class="muted">Share your signup link. '+count+' '+(count===1?'friend has':'friends have')+' joined through it.</p><label>Link to share<input readonly value="'+esc(share)+'"></label></details>';
}
function reviewLink(order){
 const config=retentionSettings();
 const value=order.store==='san-pedro'?config.sanPedroReview:config.belizeCityReview;
 return value?'<a class="btn alt" href="'+esc(value)+'" target="_blank" rel="noopener">Leave a Google Review</a>':'';
}
function feedbackPage(id){
 const user=member(),order=state.orders.find(row=>row.id===id&&row.member===user?.id&&row.status==='Completed');
 if(!order)return section('Joe’s Meats','Order feedback','Sign in to review a completed order.','<a class="btn" href="#account">Go to Account</a>');
 const rating='<fieldset class="feedback-stars"><legend>Your rating</legend>'+[1,2,3,4,5].map(value=>'<label><input type="radio" name="rating" value="'+value+'" required><span>'+value+' ★</span></label>').join('')+'</fieldset>';
 const form=order.feedback?'<p class="sub">Thanks for sharing your feedback.</p>':'<form class="stack" data-form="feedback" data-id="'+esc(id)+'">'+rating+'<label>Comments (optional)<textarea name="comments" maxlength="500"></textarea></label><button class="btn">Send Feedback</button></form>';
 return section(storeName(order.store),'How was your order?','Order '+esc(order.code)+' · Share your experience with Joe’s Meats.','<div class="panel stack">'+form+reviewLink(order)+'</div>');
}
function adminRetention(){
 const config=retentionSettings();
 const feedback=state.orders.filter(order=>order.feedback).slice().reverse();
 const entries=state.members.flatMap(user=>rewardsFor(user).map(pass=>({pass,user}))).slice(0,12);
 return '<div class="split"><form class="panel stack" data-form="retention"><h3>Offers and review links</h3>'
  +input('Welcome offer','welcomeOffer',config.welcomeOffer,'text','required maxlength="100"')
  +input('Welcome discount ($)','welcomeAmount',config.welcomeAmount,'number','required min="0.01" step="0.01"')
  +input('Birthday offer','birthdayOffer',config.birthdayOffer,'text','required maxlength="100"')
  +input('Birthday discount ($)','birthdayAmount',config.birthdayAmount,'number','required min="0.01" step="0.01"')
  +input('Belize City Google review link','belizeCityReview',config.belizeCityReview,'url')
  +input('San Pedro Google review link','sanPedroReview',config.sanPedroReview,'url')
  +'<p class="muted">Welcome offers expire in 14 days. Unused offers get one follow-up after seven days.</p>'+fieldButton()+'</form>'
  +'<div class="stack"><div class="panel stack"><h3>Demo timeline</h3><p class="muted">Demo date: '+displayDate(demoNow())+'. Advance the demo to test inbox follow-ups.</p><div class="actions"><button class="btn alt" data-action="advanceRetention" data-value="1">Advance 1 Day</button><button class="btn alt" data-action="advanceRetention" data-value="7">Advance 7 Days</button></div></div></div>'
  +'<div class="panel"><h3>Recent member offers</h3>'+(entries.length?entries.map(({pass,user})=>'<div class="line row"><span>'+esc(user.name)+' · '+(pass.type==='welcome'?'Welcome':'Birthday')+'</span><span class="muted">'+(pass.redeemed?'Redeemed':demoNow()>=pass.expires?'Expired':'Available')+'</span></div>').join(''):'<p class="muted">Member offers will appear here.</p>')+'</div>'
  +'<div class="panel"><h3>Order feedback</h3>'+(feedback.length?feedback.map(order=>'<div class="line"><strong>'+esc(order.code)+' · '+storeName(order.store)+' · '+order.feedback.rating+'/5</strong><p class="muted">'+esc(order.feedback.comments)+'</p></div>').join(''):'<p class="muted">Completed-order feedback will appear here.</p>')+'</div></div>';
}

function points(user,amount,label){
 user.points+=amount;user.history.unshift({points:amount,label});
}
function changeOrder(action,id){
 const order=state.orders.find(row=>row.id===id);
 if(!order)return;
 const user=state.members.find(row=>row.id===order.member);
 if(action==='confirmOrder'&&order.status==='Requested'){
  order.status='Confirmed';
  addMessage(user,'Order confirmed','Joe’s Meats confirmed order '+order.code+'.');
 }
 if(action==='completeOrder'&&order.status==='Confirmed'){
  order.status='Completed';
  if(user&&!user.firstCompletedAt)user.firstCompletedAt=demoNow();
  const earned=Math.floor(Math.max(0,Math.round((order.total-(order.deliveryFee||0))*100)/100)*order.rate);
  if(earned)points(user,earned,(order.fulfillment==='delivery'?'Delivery ':'Pickup ')+order.code);
  addMessage(user,'Order completed','Order '+order.code+' is complete.'+(earned?' You earned '+earned+(earned===1?' point.':' points.') :''),'#feedback/'+order.id);
 }
 if(action==='cancelOrder'&&['Requested','Confirmed'].includes(order.status)){
  order.status='Cancelled';
  addMessage(user,'Order cancelled','Order '+order.code+' was cancelled.');
  if(order.memberOffer&&user){const pass=rewardsFor(user).find(item=>item.code===order.memberOffer&&item.orderId===order.id);if(pass){delete pass.redeemed;delete pass.orderId;}}
  if(order.redeemed)points(state.members.find(row=>row.id===order.member),order.redeemed,'Refund for '+order.code);
 }
}
function animateCartAdd(item,source){
 if(!source||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const icon=$('nav-cart')?.querySelector('.cart-nav-icon');
 if(!icon?.animate)return;
 const target=icon.getBoundingClientRect();
 const x=target.left+target.width/2-source.left-source.width/2;
 const y=target.top+target.height/2-source.top-source.height/2;
 const thumbnail=document.createElement('img');
 thumbnail.src=item.image;
 thumbnail.alt='';
 thumbnail.className='cart-fly';
 thumbnail.setAttribute('aria-hidden','true');
 thumbnail.style.left=(source.left+source.width/2-28)+'px';
 thumbnail.style.top=(source.top+source.height/2-28)+'px';
 document.body.append(thumbnail);
 const motion=thumbnail.animate([
  {transform:'translate(0,0) scale(1)',opacity:1},
  {transform:'translate('+x*.52+'px,'+(y*.45-46)+'px) scale(.73)',opacity:1,offset:.55},
  {transform:'translate('+x+'px,'+y+'px) scale(.18)',opacity:.1}
 ],{duration:480,easing:'cubic-bezier(.35,0,.2,1)',fill:'forwards'});
 motion.oncancel=()=>thumbnail.remove();
 motion.onfinish=()=>{
  thumbnail.remove();
  const current=$('nav-cart')?.querySelector('.cart-nav-icon');
  current?.animate([{transform:'scale(1)'},{transform:'scale(1.2)'},{transform:'scale(1)'}],{duration:220});
 };
}
function commit(message){
 processRetention();
 try {persist();}catch{try{state=JSON.parse(localStorage.getItem(key))||structuredClone(seed)}catch{state=structuredClone(seed)}render();throw new Error('Browser storage is full or unavailable. Try a smaller image or use a hosted demo.');}
 render();if(message)notify(message);
}
document.addEventListener('change',event=>{
 const field=event.target;
 if(field.id==='admin-order-store'){adminOrderStore=validStore(field.value)||'';render();$('admin-order-store')?.focus();return;}
 if(!field.hasAttribute?.('data-product-photo')||!field.files?.[0])return;
 const preview=$('admin-product-preview');
 const url=URL.createObjectURL(field.files[0]);
 preview.onload=preview.onerror=()=>URL.revokeObjectURL(url);
 preview.src=url;
});
document.addEventListener('input',event=>{
 if(event.target.id==='admin-product-search'||event.target.id==='admin-product-category'){
  if(event.target.id==='admin-product-search')adminProductQuery=event.target.value;
  else adminProductCategory=event.target.value;
  $('admin-product-list').innerHTML=adminProductRows();
  return;
 }
 const cutForm=event.target.closest?.('[data-form="addCut"]');
 if(cutForm&&['size','quantity'].includes(event.target.name)){refreshCutEstimate(cutForm);return;}
 if(event.target.name==='checkoutOffer'){
  selectedOffer=event.target.value;
  $('cart-estimate').innerHTML=estimateMarkup(estimate(redeemSelected));
  return;
 }
 if(event.target.name==='redeem'){
  redeemSelected=event.target.checked;
  $('cart-estimate').innerHTML=estimateMarkup(estimate(redeemSelected));
  return;
 }
 if(event.target.id!=='catalog-search')return;
 search=event.target.value;
 const results=$('catalog-results');
 if(results)results.innerHTML=cards(matchingCuts());
});
document.addEventListener('submit',async event=>{
 const form=event.target;
 if(!form.dataset.form)return;
 event.preventDefault();
 const button=event.submitter||form.querySelector('button');
 if(button)button.disabled=true;
 const data=new FormData(form), val=name=>String(data.get(name)||'').trim(), id=form.dataset.id;
 let message='Changes saved.', newMember=false, cartAddition;
 try{
  switch(form.dataset.form){
   case 'profile': {
    const email=val('email').toLowerCase(), phone=val('phone'), number=phoneKey(phone);
    if(number.length<7||number.length>15)throw new Error('Enter a valid phone number, including any country or area code you used before.');
    if(!val('name')||!val('phone')||!val('address'))throw new Error('Complete all contact fields.');
    const user=member();
    if(state.members.some(row=>row.email===email&&row.id!==user?.id)){throw new Error('That email already has a demo account. Use the demo sign-in below.');}
    if(state.members.some(row=>phoneKey(row.phone)===number&&row.id!==user?.id))throw new Error('That phone number already belongs to a demo account. Sign in with your number.');
    const birthday=birthdayFrom(Number(val('birthdayMonth')),Number(val('birthdayDay')));
    if(data.has('birthdayOpt')&&!birthday)throw new Error('Enter a birthday month and day to receive birthday offers.');
    const details={name:val('name'),phone,email,address:val('address'),birthday,birthdayOpt:data.has('birthdayOpt'),emailOpt:data.has('emailOpt'),smsOpt:data.has('smsOpt')};
    if(user){
     const newPhoto=data.get('avatar');
     if(data.has('removeAvatar'))details.avatar='';
     else if(newPhoto?.size)details.avatar=await readImage(newPhoto,'',384);
     Object.assign(user,details);
    }else{
     const bonus=state.settings.bonus, newUser={...details,id:uid(),points:0,history:[],store:orderStore()};
     if(bonus)points(newUser,bonus,'Welcome points');
     const referrer=referralId&&state.members.find(row=>row.id===referralId);
     if(referrer)newUser.referredBy=referrer.id;
     state.members.push(newUser);state.memberId=newUser.id;newMember=true;
     const now=demoNow();
     const pass=addPass(newUser,'welcome',now,now+14*dayMs,retentionSettings().welcomeOffer);
     notePass(newUser,'Welcome to Joe’s Meats, '+firstName(newUser),pass);
    }
    break;
   }
   case 'signin':{
    const number=phoneKey(val('phone'));
    const user=number&&state.members.find(row=>phoneKey(row.phone)===number);
    if(!user)throw new Error('No demo account found with that phone number on this browser.');
    state.memberId=user.id;state.activeStore=scannedStore||validStore(user.store)||validStore(state.activeStore)||defaultStore;message='Signed in for '+storeName(orderStore())+'.';break;
   }
   case 'addCut': {
    const item=product(id), qty=Number(val('quantity'));
    if(!item?.available||!Number.isInteger(qty)||qty<1||qty>99)throw new Error('Choose a quantity between 1 and 99.');
    const size=isByWeight(item)?Number(val('size')||1):1;
    if(![.5,1,2].includes(size))throw new Error('Select a valid weight.');
    state.cart[id]=(state.cart[id]||0)+qty*size;
    cartAddition={item:product(id),origin:button?.getBoundingClientRect?.()};
    message='Added to cart.';break;
   }
   case 'order': {
    const user=member(), s=state.settings;
    if(!user||!cart().length)return;
    const id=uid(), code='JM-'+String(state.orders.length+1001);
    const method=fulfillment(), quote=estimate(data.has('redeem'),val('checkoutOffer'));
    if(val('checkoutOffer')&&!quote.offerDiscount)throw new Error('That offer is unavailable. Select another offer or continue without it.');
    const redeemed=quote.discount>0?s.goal:0;
    const address=method==='delivery'?user.address:'';
    if(method==='delivery'&&!address?.trim())throw new Error('Add a delivery address in your account.');
    if(quote.offerDiscount){quote.pass.redeemed=demoNow();quote.pass.orderId=id;}
    if(redeemed)points(user,-redeemed,'Redeemed on '+code);
    state.orders.push({id,code,member:user.id,status:'Requested',rate:s.rate,redeemed,store:orderStore(),fulfillment:method,address,subtotal:quote.subtotal,deliveryFee:quote.fee,discount:quote.discount,offerDiscount:quote.offerDiscount,memberOffer:quote.offerDiscount?quote.pass.code:null,total:quote.total,items:cart().map(row=>({name:row.item.name,price:salePrice(row.item),regularPrice:row.item.price,unit:row.item.unit,quantity:row.quantity}))});
    addMessage(user,'Order requested','Order '+code+' was sent to '+storeName(orderStore())+' for confirmation.');
    state.cart={};redeemSelected=false;selectedOffer='';message=(method==='delivery'?'Delivery':'Pickup')+' requested. Order '+code+'.';break;
   }
   case 'product': {
    const image=await readImage(data.get('photo'),val('image'));
    if(!val('name')||!val('unit')||!val('detail'))throw new Error('Complete the product details.');
    const price=Number(val('price')), promoPrice=val('promoPrice')===''?null:Number(val('promoPrice'));
    if(val('price')===''||!Number.isFinite(price)||price<0)throw new Error('Enter a valid regular price.');
    if(promoPrice!==null&&(!Number.isFinite(promoPrice)||promoPrice<0||promoPrice>=price))throw new Error('Enter a promo price below the regular price, or leave it blank.');
    adminProductId=updateItem(state.products,id,{name:val('name'),category:val('category'),price,promoPrice,label:val('productLabel').slice(0,28),unit:val('unit'),image,detail:val('detail'),available:data.has('available')});break;
   }
   case 'feedback':{
    const user=member(), order=state.orders.find(row=>row.id===id&&row.member===user?.id&&row.status==='Completed');
    const rating=Number(val('rating'));
    if(!order||order.feedback||!Number.isInteger(rating)||rating<1||rating>5)throw new Error('Choose a rating for a completed order.');
    order.feedback={rating,comments:val('comments').slice(0,500)};
    message='Thanks for your feedback.';break;
   }
   case 'retention':{
    const link=name=>{
     const url=val(name);
     if(url&&new URL(url).protocol!=='https:')throw new Error('Review links must use HTTPS.');
     return url;
    };
    if(!val('welcomeOffer')||!val('birthdayOffer'))throw new Error('Enter both offer descriptions.');
    const welcomeAmount=Number(val('welcomeAmount')),birthdayAmount=Number(val('birthdayAmount'));
    if(![welcomeAmount,birthdayAmount].every(amount=>Number.isFinite(amount)&&amount>0))throw new Error('Enter valid checkout discounts.');
    state.retention={welcomeOffer:val('welcomeOffer'),welcomeAmount,birthdayOffer:val('birthdayOffer'),birthdayAmount,belizeCityReview:link('belizeCityReview'),sanPedroReview:link('sanPedroReview')};
    break;
   }
   case 'offer': {
    const image=await readImage(data.get('photo'),val('image'),1600);
    if(!/^(home|shop|rewards|cart|account|product\/[\w-]+)$/.test(val('route')))throw new Error('Enter an app page or a product route.');
    updateItem(state.offers,id,{label:val('label'),cta:val('cta'),route:val('route'),title:val('title'),copy:val('copy'),image});break;
   }
   case 'rename':
   case 'category':{
    const name=val('name');
    if(!name||name.toLowerCase()==='all cuts'||state.categories.some(row=>row!==id&&row.toLowerCase()===name.toLowerCase()))throw new Error('Enter a unique category name.');
    if(id){
     state.categories=state.categories.map(row=>row===id?name:row);
     state.products.forEach(item=>{if(item.category===id)item.category=name;});
     if(category===id)category=name;
     if(adminProductCategory===id)adminProductCategory=name;
    }else state.categories.push(name);
    break;
   }
   case 'points': {
    const user=state.members.find(row=>row.id===id), delta=Number(val('points'));
    if(!delta||user.points+delta<0)throw new Error('Enter a points adjustment that leaves a positive or zero balance.');
    points(user,delta,'Staff adjustment');break;
   }
   case 'liveCampaign':{
    if(val('body').length>280)throw new Error('Keep the offer message to 280 characters.');
    if(!form.dataset.campaignId)form.dataset.campaignId=crypto.randomUUID();
    const result=await messagingRequest('campaign',{id:form.dataset.campaignId,title:val('title'),body:val('body'),store:val('store'),sms:data.has('sms'),push:data.has('push')},val('staffToken'));
    form.reset();
    delete form.dataset.campaignId;
    notify('Queued '+result.queued.sms+' SMS and '+result.queued.push+' push notifications.');
    return;
   }
   case 'campaign': {
    const email=data.has('email')?state.members.filter(user=>user.emailOpt).length:0;
    const sms=data.has('sms')?state.members.filter(user=>user.smsOpt).length:0;
    if(!data.has('email')&&!data.has('sms'))throw new Error('Select a campaign channel.');
    state.campaigns.push({subject:val('subject'),message:val('message'),email,sms,date:new Date().toISOString()});message='Simulation recorded. No messages sent.';break;
   }
   case 'settings':{
    const logo=await readImage(data.get('photo'),val('image'));
    const rewardsBanner=await readImage(data.get('rewardsPhoto'),val('rewardsBanner')||state.settings.rewardsBanner,1600);
    Object.assign(state.settings,{logo,rewardsBanner,ticker:val('ticker'),rate:Number(val('rate')),bonus:Number(val('bonus')),goal:Number(val('goal')),discount:Number(val('discount'))});break;
   }
  }
  commit(newMember?'':message);
  if(cartAddition)animateCartAdd(cartAddition.item,cartAddition.origin);
  if(form.dataset.form==='profile')queueMemberMessaging(member());
  if(newMember){showWelcome("home");return;}
  if(form.dataset.form==='profile'&&route()==='account/edit')location.hash='account';
  if(form.dataset.form==='order')location.hash='account';
  if(route()==='join'&&['profile','signin'].includes(form.dataset.form))location.hash='rewards';
 }catch(error){notify(error.message||'Try again.');}
 finally{if(button)button.disabled=false;}
});
document.addEventListener('pointerdown',event=>{
 if(inboxOpen&&!event.target.closest('#notification-panel, #notifications-button'))setInbox(false);
});
document.addEventListener('keydown',event=>{
 if(inboxOpen&&event.key==='Escape'){event.preventDefault();setInbox(false,true);}
});
document.addEventListener('click',async event=>{
 const button=event.target.closest('[data-action]');
 if(!button)return;
 const {action,value}=button.dataset;
 try{
  switch(action){
   case 'inbox':setInbox(!inboxOpen);break;
   case 'closeInbox':setInbox(false,true);break;
   case 'enableAlerts':await changeAlerts(true);break;
   case 'disableAlerts':await changeAlerts(false);break;
   case 'advanceRetention':
    if(value==='1'||value==='7'){state.retentionDays=(state.retentionDays||0)+Number(value);commit('Demo timeline updated.');}
    break;
   case 'cutQuantity':{
    const field=$('cut-quantity');
    field.value=Math.max(1,Math.min(99,(Number(field.value)||1)+Number(value)));
    refreshCutEstimate(button.closest('form'));break;
   }
   case 'messagingStatus':{
    const form=button.closest('form'), token=new FormData(form).get('staffToken');
    if(!token)throw new Error('Enter the messaging staff token.');
    const result=await messagingRequest('status',null,token);
    $('messaging-status').innerHTML=result.jobs.length
     ?'<ul>'+result.jobs.map(row=>'<li>'+esc(row.channel)+' · '+esc(row.status)+' · '+row.count+'</li>').join('')+'</ul>'
     :'<p class="muted">No delivery jobs yet.</p>';
    break;
   }
   case 'slide':next(Number(value)-slide);break;
   case 'pause':paused=!paused;next(0);$('offer')?.querySelector('.pause')?.focus();break;
   case 'category':category=value;render();break;
   case 'adminTab':adminTab=value;render(true);break;
   case 'editProduct':
    adminProductId=value;render();
    if(matchMedia('(max-width:620px)').matches)$('admin-product-editor')?.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    break;
   case 'closeProduct':adminProductId='';render();break;
   case 'add':{
    const item=product(value);
    if(item?.available){
     const origin=button.getBoundingClientRect?.();
     state.cart[value]=(state.cart[value]||0)+1;
     commit('Added to cart.');
     animateCartAdd(item,origin);
    }
    break;
   }
   case 'fulfillment':
    if(value==='pickup'||value==='delivery'){state.fulfillment=value;commit();}
    break;
   case 'minus':{
    const remaining=state.cart[value]-1;
    if(remaining>0)state.cart[value]=remaining;else delete state.cart[value];
    commit();break;
   }
   case 'signout':state.memberId=null;commit('Signed out.');break;
   case 'install':
    if(installPrompt){await installPrompt.prompt();installPrompt=null;}
    else notify('Use your browser menu to add Joe’s Meats to your home screen.');
    break;
   case 'deleteProduct':
    if(confirm('Delete this product from the catalog?')){state.products=state.products.filter(row=>row.id!==value);if(adminProductId===value)adminProductId='';delete state.cart[value];commit('Product deleted.');}
    break;
   case 'deleteOffer':
    if(confirm('Delete this offer?')){state.offers=state.offers.filter(row=>row.id!==value);slide=0;commit('Offer deleted.');}
    break;
   case 'deleteCategory':
    if(state.products.some(row=>row.category===value))throw new Error('Move its products to another category first.');
    if(state.categories.length===1)throw new Error('Keep at least one category.');
    state.categories=state.categories.filter(row=>row!==value);if(category===value)category='All cuts';if(adminProductCategory===value)adminProductCategory='';commit('Category deleted.');break;
   case 'offerUp':
   case 'offerDown':{
    const from=Number(value),to=from+(action==='offerUp'?-1:1);
    if(to>=0&&to<state.offers.length){[state.offers[from],state.offers[to]]=[state.offers[to],state.offers[from]];slide=0;commit('Offer order updated.');}
    break;
   }
   case 'confirmOrder':
   case 'completeOrder':
   case 'cancelOrder':
    changeOrder(action,value);commit('Order updated.');break;
  }
 }catch(error){notify(error.message||'Try again.');}
});
let welcomeTimer;
function dismissWelcome(){
 const dialog=$('welcome-screen');
 if(!dialog.open||dialog.className.includes('leaving'))return;
 clearTimeout(welcomeTimer);
 const finish=()=>{
  dialog.close();
  dialog.className='welcome-screen';
  $('app').focus({preventScroll:true});
 };
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){finish();return;}
 dialog.className='welcome-screen leaving';
 welcomeTimer=setTimeout(finish,420);
}
function showWelcome(destination){
 const dialog=$('welcome-screen');
 if(dialog.open)return;
 const logo=$('welcome-logo');
 logo.src=state.settings.logo;
 logo.className=state.settings.logo===seed.settings.logo?'default-logo':'';
 dialog.className='welcome-screen';
 dialog.showModal();
 if(destination)location.hash=destination;
 welcomeTimer=setTimeout(dismissWelcome,matchMedia('(prefers-reduced-motion: reduce)').matches?620:1540);
}
$('welcome-screen').oncancel=event=>{event.preventDefault();dismissWelcome();};
window.addEventListener('hashchange',()=>{inboxOpen=false;render(true);window.scrollTo(0,0);if(!$('welcome-screen').open)$('app').focus({preventScroll:true});});
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;});
if('serviceWorker' in navigator && location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
setInterval(()=>{if(route()==='home'&&!paused&&state.offers.length>1&&!$('offer')?.matches(':hover, :focus-within')&&!document.hidden)next(1);},6500);
window.addEventListener('pageshow',event=>{if(event.persisted)showWelcome();});
if(matchMedia('(display-mode: standalone)').matches||navigator.standalone){
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)showWelcome();});
}
if(processRetention()||scannedStore){try{persist();}catch{/* Keep the current demo state available. */}}
setInterval(()=>{if(!document.hidden&&processRetention()){try{persist();renderInbox();}catch{/* Try again when the demo is reopened. */}}},60000);
render(true);
showWelcome();
if(hostedMessaging())discoverMessaging().then(config=>{if(config){renderInbox();if(route()==='admin'&&['Campaigns','QR & Install'].includes(adminTab))render();if(member()?.messagingPending)queueMemberMessaging(member());}});
