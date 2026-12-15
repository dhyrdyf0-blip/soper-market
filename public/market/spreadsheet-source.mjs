import {readSheet} from 'read-excel-file/browser';
import Papa from 'papaparse';
export function decimalText(raw) {
 const match=/^([+-]?)(\d+)(?:\.(\d+))?[Ee]([+-]?\d+)$/.exec(raw);
 if(!match)return raw;
 const exp=Number(match[4]);
 if(!Number.isInteger(exp)||Math.abs(exp)>60)return raw;
 const digits=match[2]+(match[3]||''),pos=match[2].length+exp;
 const value=pos<=0?'0.'+'0'.repeat(-pos)+digits:
 pos>=digits.length?digits+'0'.repeat(pos-digits.length):digits.slice(0,pos)+'.'+digits.slice(pos);
 return (match[1]==='-'?'-':'')+(value.includes('.')?value.replace(/0+$/,'').replace(/\.$/,''):value);
}
export async function readProductSheet(file) {
 if (!file || file.size>3000000) throw Error('اختر ملفًا حتى 3 ميغابايت');
 if (/\.xlsx$/i.test(file.name)) return readSheet(file,1,{parseNumber:decimalText});
 if (!/\.csv$/i.test(file.name)) throw Error('الصيغ المدعومة: XLSX وCSV');
 const out=Papa.parse(await file.text());
 if (out.errors.some(e=>e.type==='Quotes')) throw Error('ملف CSV غير صالح');
 return out.data;
}
