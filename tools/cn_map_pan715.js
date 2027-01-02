// SPDX-License-Identifier: GPL-3.0-only
  // backboneCommon cancels document touchmove. The regular CN raid passes
  // drags to the native map. Archived routes own a scrollable map instead.
  // Keep the stock tap threshold, including a drag that returns to its pin.
  function bindPan715(el) {
    let start;
    el.style.touchAction = 'none';
    function down(event) {
      const touches = event.touches;
      if (touches.length !== 1) {
        start = {moved:true};
        return;
      }
      const touch = touches[0], rect = el.getBoundingClientRect();
      start = {id:touch.identifier, x:touch.clientX, y:touch.clientY,
        left:el.scrollLeft, top:el.scrollTop,
        sx:el.clientWidth/rect.width, sy:el.clientHeight/rect.height};
    }
    function move(event) {
      if (!start) return;
      const touch = event.touches[0];
      if (event.touches.length !== 1 || touch.identifier !== start.id) {
        start = {moved:true};
        return;
      }
      const dx = start.x - touch.clientX, dy = start.y - touch.clientY;
      if (!start.moved && Math.max(Math.abs(dx), Math.abs(dy)) < 16) return;
      if (event.cancelable) event.preventDefault();
      start.moved = true;
      el.scrollLeft = start.left + dx * start.sx;
      el.scrollTop = start.top + dy * start.sy;
    }
    function up(event) {
      if (start?.moved && event.cancelable) event.preventDefault();
      if (!event.touches.length || event.type === 'touchcancel') start = null;
    }
    el.addEventListener('touchstart', down, {passive:true});
    el.addEventListener('touchmove', move, {passive:false});
    el.addEventListener('touchend', up, {passive:false});
    el.addEventListener('touchcancel', up);
    return () => {
      el.removeEventListener('touchstart', down);
      el.removeEventListener('touchmove', move);
      el.removeEventListener('touchend', up);
      el.removeEventListener('touchcancel', up);
    };
  }
