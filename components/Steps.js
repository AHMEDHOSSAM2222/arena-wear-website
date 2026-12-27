export default function Steps({lang,step}){
  const labels=lang==='ar'?['السلة','الشحن والدفع','تأكيد الطلب']:['Bag','Delivery & payment','Confirmation']
  return <ol className="checkout-steps">{labels.map((label,i)=><li key={i} aria-current={step===i?'step':undefined}
    className={i<=step?'reached':''}><span>{i<step?'✓':i+1}</span>{label}</li>)}</ol>
}
