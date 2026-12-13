const liked=p=>state.likes.includes(p.id);
function toggleFavorite(like){
    state.likes=state.likes.includes(like)?state.likes.filter(id=>id!==like):[...state.likes,like];
}
