function storefrontFooter(){
 const {contact,track,admin}=accountLinks();
 return `<footer class="bound"><b>© <img src="../qitaf.svg" alt="${localText('قطاف','Qitaf')}"></b>
 ${contact}${track}${admin}</footer>`;
}
