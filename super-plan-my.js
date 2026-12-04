// Creador: Sergio Ávila - ECI 380 Huelva
const superState={data:null,model:null,product:null};
const byId=id=>document.getElementById(id);
const euro=value=>new Intl.NumberFormat("es-ES",{style:"currency",currency:"EUR"}).format(value);
const roundMoney=value=>Math.round((value+Number.EPSILON)*100)/100;
const unique=values=>[...new Set(values)];
const modelFor=product=>product.name.replace(/\s+(?:256GB|512GB|1TB|2TB)$/,"");
const modelOrder=["iPhone 18 Pro Max","iPhone 18 Pro","iPhone Duo","iPhone 17 Pro Max","iPhone 17 Pro","iPhone 17","iPhone 17e"];

function monthlyPayment(principal,annualRate,months,residual){
  const rate=annualRate/100/12;
  return rate*(principal-residual/Math.pow(1+rate,months))/(1-Math.pow(1+rate,-months));
}
function financingEstimate(principal,annualRate,months,residual){
  const regular=roundMoney(monthlyPayment(principal,annualRate,months,residual));
  let balance=principal;
  let interests=0;
  for(let period=1;period<months;period++){
    const interest=roundMoney(balance/12*annualRate/100);
    interests+=interest;
    balance-=regular-interest;
  }
  const finalInterest=roundMoney(balance/12*annualRate/100);
  interests=roundMoney(interests+finalInterest);
  const adjustedFinal=roundMoney(balance-residual+finalInterest);
  return {regular,adjustedFinal,interests};
}
function calculateTAE(principal,months,residual,regular,adjustedFinal){
  const flows=[-principal,...Array(months-1).fill(regular),adjustedFinal,residual];
  const npv=rate=>flows.reduce((total,flow,index)=>total+flow/Math.pow(1+rate,index),0);
  let low=0,high=.1;
  for(let iteration=0;iteration<80;iteration++){
    const middle=(low+high)/2;
    if(npv(middle)>0)low=middle;else high=middle;
  }
  return (Math.pow(1+(low+high)/2,12)-1)*100;
}
function bonusFor(spend){
  return superState.data.bonusTiers.filter(tier=>spend>=tier.minimumSpend).at(-1);
}
function renderModels(){
  const models=unique(superState.data.products.map(modelFor)).sort((a,b)=>modelOrder.indexOf(a)-modelOrder.indexOf(b));
  if(!models.includes(superState.model))superState.model=models[0];
  byId("modelFilter").innerHTML=models.map(model=>`<button class="filter-button ${model===superState.model?"active":""}" data-model="${model}">${model.replace(/^iPhone\s+/,"")}</button>`).join("");
  byId("modelFilter").querySelectorAll("button").forEach(button=>button.onclick=()=>{
    superState.model=button.dataset.model;
    renderModels();
    renderProducts();
  });
}
function renderProducts(){
  const products=superState.data.products.filter(product=>modelFor(product)===superState.model);
  byId("productSelect").innerHTML=products.map((product,index)=>`<option value="${index}">${product.name}</option>`).join("");
  superState.product=products[0];
  byId("productSelect").onchange=()=>{
    superState.product=products[Number(byId("productSelect").value)];
    syncPriceAndResults();
  };
  syncPriceAndResults();
}
function syncPriceAndResults(){
  byId("priceInput").value=superState.product.pvp;
  renderResults();
}
function renderResults(){
  if(!superState.product)return;
  const price=Number(byId("priceInput").value)||superState.product.pvp;
  const foodSpend=Math.max(0,Number(byId("foodSpendInput").value)||0);
  const tier=bonusFor(foodSpend);
  const {months,annualRate}=superState.data;
  const estimate=financingEstimate(price,annualRate,months,superState.product.residual);
  const appliedBonus=Math.min(tier.monthlyBonus,estimate.regular);
  const netMonthly=roundMoney(Math.max(0,estimate.regular-appliedBonus));
  const totalBonus=roundMoney(appliedBonus*months);
  const grossTotal=roundMoney(price+estimate.interests);
  const netTotal=roundMoney(grossTotal-totalBonus);
  const tae=calculateTAE(price,months,superState.product.residual,estimate.regular,estimate.adjustedFinal);

  byId("tierLabel").textContent=tier.monthlyBonus?`Desde ${euro(tier.minimumSpend)} al mes`:"Sin bonificación";
  byId("bonusPreview").textContent=tier.monthlyBonus?`−${euro(appliedBonus)}`:euro(0);
  byId("netMonthlyPayment").textContent=euro(netMonthly);
  byId("monthlyPayment").textContent=euro(estimate.regular);
  byId("monthlyBonus").textContent=tier.monthlyBonus?`−${euro(appliedBonus)}`:euro(0);
  byId("residualPayment").textContent=euro(superState.product.residual);
  byId("totalBonus").textContent=tier.monthlyBonus?`−${euro(totalBonus)}`:euro(0);
  byId("interestAmount").textContent=euro(estimate.interests);
  byId("netTotalAmount").textContent=euro(netTotal);
  byId("taeValue").textContent=`TAE ${tae.toLocaleString("es-ES",{minimumFractionDigits:2,maximumFractionDigits:2})} %`;
}

byId("priceInput").addEventListener("input",renderResults);
byId("foodSpendInput").addEventListener("input",renderResults);
fetch("super-plan-my-data.json?v=50").then(response=>{if(!response.ok)throw Error();return response.json()}).then(data=>{
  superState.data=data;
  renderModels();
  renderProducts();
}).catch(()=>{byId("results").innerHTML="<h2>No se pudo cargar Super Plan My</h2><p>Actualiza la página e inténtalo de nuevo.</p>"});
