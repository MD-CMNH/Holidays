// บนคอมพิวเตอร์ แสดงแอปในกรอบรูปโทรศัพท์ (บนมือถือจริงและตอนติดตั้งเป็นแอป แสดงเต็มจอตามปกติ)
(function(){
  try{
    if(window.top!==window)return;
    if(matchMedia('(display-mode: standalone)').matches||navigator.standalone)return;
    if(innerWidth<760||sessionStorage.getItem('nophone'))return;
    var page=location.pathname.split('/').pop()||'home.html';
    location.replace('phone.html#'+encodeURIComponent(page+location.search+location.hash));
  }catch(e){}
})();
