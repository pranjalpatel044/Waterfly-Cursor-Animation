
    const canvas = document.getElementById('c');
    const ctx = canvas.getContext('2d');
    const dot = document.getElementById('dot');

    let W = canvas.width = window.innerWidth;
    let H = canvas.height = window.innerHeight;

    // Device-pixel ratio for crispness
    const DPR = Math.min(2, window.devicePixelRatio || 1);
    function resize(){
      W = canvas.width = Math.floor(window.innerWidth * DPR);
      H = canvas.height = Math.floor(window.innerHeight * DPR);
      canvas.style.width = window.innerWidth + 'px';
      canvas.style.height = window.innerHeight + 'px';
      ctx.setTransform(DPR,0,0,DPR,0,0); // draw in CSS pixels
    }
    resize();

    // Target and current pos
    let target = {x: window.innerWidth/2, y: window.innerHeight/2};
    let pos = {x: target.x, y: target.y};

    // Motion state
    let vel = {x: 0, y: 0};
    let speed = 0;
    let t = 0; // time

    // Ripples on click/touch
    const ripples = [];

    // Simple value noise for watery shimmer (tile-free)
    const nseed = Math.random()*1e6;
    function hash(x,y){
      return Math.sin(x*127.1 + y*311.7 + nseed)*43758.5453 % 1;
    }
    function lerp(a,b,u){ return a + (b-a)*u; }
    function smooth(u){ return u*u*(3-2*u); }
    function valueNoise(x,y){
      const xi = Math.floor(x), yi = Math.floor(y);
      const xf = x - xi, yf = y - yi;
      const h00 = hash(xi,yi), h10 = hash(xi+1,yi);
      const h01 = hash(xi,yi+1), h11 = hash(xi+1,yi+1);
      const u = smooth(xf), v = smooth(yf);
      return lerp(lerp(h00,h10,u), lerp(h01,h11,u), v);
    }

    // Mouse & touch
    const setTarget = (x,y)=>{ target.x = x; target.y = y; dot.style.left = x + 'px'; dot.style.top = y + 'px'; };
    window.addEventListener('mousemove', e => setTarget(e.clientX, e.clientY));
    window.addEventListener('touchmove', e => { const d=e.touches[0]; setTarget(d.clientX, d.clientY); }, {passive:true});

    function addRipple(x,y){
      ripples.push({x, y, r: 0, a: 0.8});
    }
    window.addEventListener('mousedown', e => addRipple(e.clientX, e.clientY));
    window.addEventListener('touchstart', e => { const d=e.touches[0]; addRipple(d.clientX, d.clientY); }, {passive:true});

    // Draw a single wing with watery texture
    function drawWing(cx, cy, flip, open, tilt){
      // Base control points for a butterfly wing
      const span = 160; // width
      const height = 200; // length
      const openAmt = 0.25 + open * 0.75; // 0.25..1

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(flip ? -1 : 1, 1);
      ctx.rotate(tilt);

      // Wing outline path (Bezier-ish)
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(span*0.15*openAmt, -height*0.15,
                        span*0.60*openAmt, -height*0.35,
                        span*0.50*openAmt, -height*0.70);
      ctx.bezierCurveTo(span*0.45*openAmt, -height*0.95,
                        span*0.05*openAmt, -height*0.95,
                        -span*0.10*openAmt, -height*0.65);
      ctx.bezierCurveTo(-span*0.25*openAmt, -height*0.30,
                        -span*0.10*openAmt, -height*0.10,
                        0, 0);
      ctx.closePath();

      // Water gradient fill
      const g = ctx.createLinearGradient(-span*0.1, -height, span*0.6, 20);
      g.addColorStop(0, 'rgba(10,150,220,0.95)');
      g.addColorStop(0.35, 'rgba(8,120,200,0.92)');
      g.addColorStop(0.7, 'rgba(5,90,180,0.9)');
      g.addColorStop(1, 'rgba(0,60,140,0.85)');
      ctx.fillStyle = g;
      ctx.fill();

      // Caustic shimmer overlay using value noise
      ctx.save();
      ctx.clip();
      const step = 8; // texture resolution
      for(let y=-height; y<20; y+=step){
        for(let x=-span*0.1; x<span*0.6; x+=step){
          const nx = (x*0.06) + t*0.8;
          const ny = (y*0.06) - t*0.4;
          const v = valueNoise(nx, ny);
          const a = 0.07 + v*0.08;
          ctx.fillStyle = `rgba(180,230,255,${a})`;
          ctx.fillRect(x, y, step, step);
        }
      }
      ctx.restore();

      // Veins (soft light)
      ctx.globalCompositeOperation = 'soft-light';
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(220,250,255,0.45)';
      const veins = 10;
      for(let i=0;i<veins;i++){
        const u = i/(veins-1);
        ctx.beginPath();
        ctx.moveTo(0, -u*height*0.85);
        ctx.quadraticCurveTo(span*(0.15+u*0.35)*openAmt, -height*(0.15+u*0.5), span*(0.28+u*0.2)*openAmt, -height*(0.55+u*0.25));
        ctx.stroke();
      }

      // Gloss highlight
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      ctx.ellipse(span*0.18*openAmt, -height*0.45, span*0.18, height*0.18, 0.3, 0, Math.PI*2);
      ctx.fill();

      ctx.restore();
    }

    function drawBody(cx, cy, angle){
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);

      // Thorax
      ctx.fillStyle = 'rgba(15, 80, 120, 0.95)';
      ctx.strokeStyle = 'rgba(200,240,255,0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, -6, 16, 22, 0, 0, Math.PI*2);
      ctx.fill(); ctx.stroke();

      // Abdomen (segmented, watery)
      for(let i=0;i<6;i++){
        const y = 16 + i*10;
        ctx.fillStyle = `rgba(10, 120, 170, ${0.9 - i*0.08})`;
        ctx.beginPath();
        ctx.ellipse(0, y, 10 - i*1.2, 8 - i*0.9, 0, 0, Math.PI*2);
        ctx.fill();
      }

      // Head with glassy eye
      ctx.fillStyle = 'rgba(20, 130, 190, 0.98)';
      ctx.beginPath(); ctx.arc(0, -26, 9, 0, Math.PI*2); ctx.fill();
      // Eye
      const eyeGrad = ctx.createRadialGradient(-2,-28,1, -2,-28,6);
      eyeGrad.addColorStop(0,'rgba(255,255,255,0.95)');
      eyeGrad.addColorStop(0.6,'rgba(200,240,255,0.35)');
      eyeGrad.addColorStop(1,'rgba(120,200,255,0.1)');
      ctx.fillStyle = eyeGrad;
      ctx.beginPath(); ctx.arc(-2, -28, 6, 0, Math.PI*2); ctx.fill();

      ctx.restore();
    }

    function drawReflection(drawFn){
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.filter = 'blur(6px)';
      ctx.scale(1, -1);
      drawFn();
      ctx.filter = 'none';
      ctx.restore();
    }

    function step(){
      // Physics: follow target
      const follow = 0.12;
      const ox = pos.x, oy = pos.y;
      pos.x += (target.x - pos.x) * follow;
      pos.y += (target.y - pos.y) * follow;
      vel.x = pos.x - ox; vel.y = pos.y - oy;
      speed = Math.hypot(vel.x, vel.y);

      dot.style.left = target.x + 'px';
      dot.style.top  = target.y + 'px';

      t += 0.016 + speed*0.008; // faster shimmer when moving

      // Clear with subtle vignette
      ctx.clearRect(0,0,canvas.width,canvas.height);

      // World transform begins (draw in CSS pixels)
      // Ripples
      for(let i=ripples.length-1;i>=0;i--){
        const r = ripples[i];
        r.r += 6 + speed*0.4;
        r.a *= 0.97;
        if(r.a < 0.02) ripples.splice(i,1);
        ctx.beginPath();
        ctx.lineWidth = 2;
        ctx.strokeStyle = `rgba(150,220,255,${r.a})`;
        ctx.arc(r.x, r.y, r.r, 0, Math.PI*2);
        ctx.stroke();
      }

      // Waterfly parameters
      const flap = Math.sin(t*6) * (0.35 + Math.min(speed*1.6, 0.9));
      const open = 0.6 + Math.abs(flap)*0.35; // wing openness 0..1
      const tilt = (flap*0.5) + (vel.x*0.05);
      const angle = Math.atan2(vel.y, vel.x) + Math.PI/2; // face movement

      const cx = pos.x, cy = pos.y;

      // Draw reflection (below, mirrored)
      drawReflection(()=>{
        ctx.translate(cx, -cy + H*2); // mirror around horizon-ish
        drawWing(0,0,true, open, -tilt);
        drawWing(0,0,false,open, tilt);
        drawBody(0,0, angle);
      });

      // Drop shadow under body
      ctx.save();
      ctx.filter = 'blur(12px)';
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = 'rgba(0,0,0,1)';
      ctx.beginPath();
      ctx.ellipse(cx + 10, cy + 28, 38, 12, 0, 0, Math.PI*2);
      ctx.fill();
      ctx.restore();

      // Main waterfly
      drawWing(cx, cy, true,  open, -tilt);
      drawWing(cx, cy, false, open,  tilt);
      drawBody(cx, cy, angle);

      // Subtle sparkles around wings
      const sparkCount = 16;
      for(let i=0;i<sparkCount;i++){
        const a = (i/sparkCount)*Math.PI*2 + t*0.6;
        const r = 40 + (i%2?22:10);
        const sx = cx + Math.cos(a)*r + Math.sin(t*1.3+i)*2;
        const sy = cy + Math.sin(a)*r + Math.cos(t*1.1+i)*2;
        ctx.globalAlpha = 0.08 + Math.abs(Math.sin(t*2 + i))*0.12;
        ctx.fillStyle = '#cfefff';
        ctx.fillRect(sx, sy, 2, 2);
      }

      requestAnimationFrame(step);
    }

    step();

    window.addEventListener('resize', resize);
