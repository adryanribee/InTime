export function cpfDigits(value) {
 if(typeof value!=='string' || /[^0-9.\s-]/.test(value)) return '';
 const cpf=value.replace(/\D/g,'');
 if(!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return '';
 for(const length of [9,10]){
  let sum=0;
  for(let i=0;i<length;i++)sum+=Number(cpf[i])*(length+1-i);
  if((sum*10%11)%10!==Number(cpf[length]))return '';
 }
 return cpf;
}
