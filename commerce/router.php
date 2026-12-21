<?php
// Development entry point. Expose only the connected storefront and its assets.
header("Content-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://tile.openstreetmap.org; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'");
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: strict-origin-when-cross-origin');
$path=explode('?',$_SERVER['REQUEST_URI'],2)[0];
if(in_array($path,['/','/index.php','/market'],true)){header('Location: /market/');exit;}
if($path==='/market/api.php'){require dirname(__DIR__).'/market.php';exit;}
if($path==='/market/')$path='/market/index.html';
$types=['css'=>'text/css','js'=>'text/javascript','html'=>'text/html','woff2'=>'font/woff2','png'=>'image/png','webp'=>'image/webp','svg'=>'image/svg+xml','webmanifest'=>'application/manifest+json'];
if(!preg_match('~^/(market/[-_a-zA-Z0-9]+\.(html|js|webmanifest|png|webp|css)|[-_a-zA-Z0-9]+\.(png|svg|woff2|css))$~D',$path)||!is_file(dirname(__DIR__).'/public'.$path)){
 http_response_code(404);exit;
}
header('Content-Type: '.$types[pathinfo($path,PATHINFO_EXTENSION)]);
readfile(dirname(__DIR__).'/public'.$path);
