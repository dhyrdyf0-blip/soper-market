function storefrontFooter(){
 const {contact,track}=accountLinks();
 return `<footer class="bound"><b>© <img src="../qitaf.svg" alt="قطاف"></b>
 ${contact}${track}</footer>`;
}
