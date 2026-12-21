function storefrontFooter(){
 const {contact,track}=accountLinks();
 return `<footer class="bound"><b>© <img src="../${english?'qitaf-en':'qitaf'}.svg" alt="${localText('قطاف','Qitaf')}"></b>
 ${contact}${track}</footer>`;
}
