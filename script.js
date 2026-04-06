document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('bg-canvas');
    const ctx = canvas.getContext('2d');
    const cursor = document.getElementById('custom-cursor');
    const cursorTrail = document.getElementById('cursor-trail');
    const loader = document.getElementById('page-loader');
    const scrollProgress = document.getElementById('scroll-progress');

    let mouseX = 0, mouseY = 0;
    let trailX = 0, trailY = 0;
    let cursorVisible = false;

    window.addEventListener('mousemove', (e) => {
        mouseX = e.clientX;
        mouseY = e.clientY;
        if (!cursorVisible) {
            cursorVisible = true;
            cursor.classList.add('visible');
            cursorTrail.classList.add('visible');
        }
    });

    window.addEventListener('mouseleave', () => {
        cursorVisible = false;
        cursor.classList.remove('visible');
        cursorTrail.classList.remove('visible');
    });

    const interactiveEls = document.querySelectorAll('a, button, .project-card, .live-card, .repo-item');

    interactiveEls.forEach(el => {
        el.addEventListener('mouseenter', () => {
            cursor.classList.add('hovering');
            cursorTrail.classList.add('hovering');
        });
        el.addEventListener('mouseleave', () => {
            cursor.classList.remove('hovering');
            cursorTrail.classList.remove('hovering');
        });
    });

    function updateCursor() {
        cursor.style.left = mouseX + 'px';
        cursor.style.top = mouseY + 'px';
        trailX += (mouseX - trailX) * 0.12;
        trailY += (mouseY - trailY) * 0.12;
        cursorTrail.style.left = trailX + 'px';
        cursorTrail.style.top = trailY + 'px';
        requestAnimationFrame(updateCursor);
    }
    updateCursor();

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const accentGreen = { r: 200, g: 255, b: 46 };
    const accentCyan = { r: 0, g: 240, b: 255 };
    const nodeLabels = ['SRV', 'API', 'DB', 'SSH', 'CDN', 'LB', 'GW', 'VPS', 'DNS', 'PROXY', 'AUTH', 'CACHE', 'MQ', 'LOG', 'MON'];

    const nodes = [];
    const nodeCount = Math.min(35, Math.floor((canvas.width * canvas.height) / 35000));
    const packets = [];
    const maxPackets = 25;
    let packetTimer = 0;

    class NetNode {
        constructor(x, y) {
            this.x = x || Math.random() * canvas.width;
            this.y = y || Math.random() * canvas.height;
            this.vx = (Math.random() - 0.5) * 0.15;
            this.vy = (Math.random() - 0.5) * 0.15;
            this.baseSize = Math.random() * 2.5 + 1.5;
            this.size = this.baseSize;
            this.label = nodeLabels[Math.floor(Math.random() * nodeLabels.length)];
            this.pulse = Math.random() * Math.PI * 2;
            this.pulseSpeed = Math.random() * 0.015 + 0.005;
            this.alpha = Math.random() * 0.25 + 0.08;
            this.color = Math.random() > 0.35 ? accentGreen : accentCyan;
            this.activity = 0;
            this.ringAlpha = 0;
            this.ringSize = 0;
        }

        update() {
            this.x += this.vx;
            this.y += this.vy;
            this.pulse += this.pulseSpeed;

            const dx = mouseX - this.x;
            const dy = mouseY - this.y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist < 180) {
                const force = (180 - dist) / 180;
                this.vx += (dx / dist) * force * 0.008;
                this.vy += (dy / dist) * force * 0.008;
            }

            this.vx *= 0.995;
            this.vy *= 0.995;

            if (this.x < 20) this.vx += 0.02;
            if (this.x > canvas.width - 20) this.vx -= 0.02;
            if (this.y < 20) this.vy += 0.02;
            if (this.y > canvas.height - 20) this.vy -= 0.02;

            this.size = this.baseSize * (1 + 0.15 * Math.sin(this.pulse));

            if (this.activity > 0) {
                this.activity -= 0.015;
                this.ringSize += 0.6;
                this.ringAlpha = this.activity * 0.4;
            }
        }

        draw() {
            const pulseAlpha = this.alpha * (0.6 + 0.4 * Math.sin(this.pulse));
            const r = this.color.r, g = this.color.g, b = this.color.b;

            if (this.activity > 0.1) {
                ctx.beginPath();
                ctx.arc(this.x, this.y, this.ringSize, 0, Math.PI * 2);
                ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${this.ringAlpha})`;
                ctx.lineWidth = 0.5;
                ctx.stroke();
            }

            ctx.beginPath();
            ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${pulseAlpha})`;
            ctx.fill();

            ctx.beginPath();
            ctx.arc(this.x, this.y, this.size + 1.5, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${pulseAlpha * 0.3})`;
            ctx.lineWidth = 0.5;
            ctx.stroke();

            if (this.alpha > 0.2) {
                ctx.font = '9px "JetBrains Mono", monospace';
                ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${pulseAlpha * 0.4})`;
                ctx.textAlign = 'center';
                ctx.fillText(this.label, this.x, this.y - this.size - 6);
            }
        }
    }

    class DataPacket {
        constructor(fromNode, toNode) {
            this.from = fromNode;
            this.to = toNode;
            this.progress = 0;
            this.speed = 0.006 + Math.random() * 0.008;
            this.alive = true;
            this.trail = [];
        }

        update() {
            this.progress += this.speed;
            if (this.progress >= 1) {
                this.to.activity = 1;
                this.to.ringSize = this.to.baseSize + 2;
                this.alive = false;
                return;
            }

            const x = this.from.x + (this.to.x - this.from.x) * this.progress;
            const y = this.from.y + (this.to.y - this.from.y) * this.progress;
            this.trail.push({ x, y });
            if (this.trail.length > 8) this.trail.shift();
        }

        draw() {
            const x = this.from.x + (this.to.x - this.from.x) * this.progress;
            const y = this.from.y + (this.to.y - this.from.y) * this.progress;
            const r = this.to.color.r, g = this.to.color.g, b = this.to.color.b;

            for (let i = 0; i < this.trail.length; i++) {
                const t = this.trail[i];
                const a = (i / this.trail.length) * 0.2;
                const s = 1 * (i / this.trail.length);
                ctx.beginPath();
                ctx.arc(t.x, t.y, s, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${a})`;
                ctx.fill();
            }

            ctx.beginPath();
            ctx.arc(x, y, 1.8, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.9)`;
            ctx.fill();

            ctx.beginPath();
            ctx.arc(x, y, 5, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.12)`;
            ctx.fill();
        }
    }

    function getNodeConnections() {
        const connections = [];
        const maxDist = 220;
        for (let i = 0; i < nodes.length; i++) {
            let closest = [];
            for (let j = 0; j < nodes.length; j++) {
                if (i === j) continue;
                const dx = nodes[i].x - nodes[j].x;
                const dy = nodes[i].y - nodes[j].y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < maxDist) closest.push({ node: nodes[j], dist });
            }
            closest.sort((a, b) => a.dist - b.dist);
            const top = closest.slice(0, 3);
            top.forEach(c => {
                if (!connections.find(conn =>
                    (conn[0] === nodes[i] && conn[1] === c.node) ||
                    (conn[0] === c.node && conn[1] === nodes[i])
                )) {
                    connections.push([nodes[i], c.node]);
                }
            });
        }
        return connections;
    }

    function drawConnections(connections) {
        connections.forEach(([a, b]) => {
            const dx = a.x - b.x;
            const dy = a.y - b.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            const alpha = Math.max(0, (1 - dist / 220)) * 0.06;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = `rgba(200, 255, 46, ${alpha})`;
            ctx.lineWidth = 0.5;
            ctx.stroke();
        });
    }

    function drawHexGrid() {
        const size = 40;
        const h = size * Math.sqrt(3);
        const cols = Math.ceil(canvas.width / (size * 1.5)) + 2;
        const rows = Math.ceil(canvas.height / h) + 2;
        ctx.strokeStyle = 'rgba(200, 255, 46, 0.012)';
        ctx.lineWidth = 0.5;
        for (let row = -1; row < rows; row++) {
            for (let col = -1; col < cols; col++) {
                const cx = col * size * 1.5;
                const cy = row * h + (col % 2 === 0 ? 0 : h / 2);
                ctx.beginPath();
                for (let i = 0; i < 6; i++) {
                    const angle = (Math.PI / 3) * i - Math.PI / 6;
                    const hx = cx + size * Math.cos(angle);
                    const hy = cy + size * Math.sin(angle);
                    if (i === 0) ctx.moveTo(hx, hy);
                    else ctx.lineTo(hx, hy);
                }
                ctx.closePath();
                ctx.stroke();
            }
        }
    }

    for (let i = 0; i < nodeCount; i++) {
        nodes.push(new NetNode());
    }

    function spawnPacket(connections) {
        if (connections.length === 0 || packets.length >= maxPackets) return;
        const conn = connections[Math.floor(Math.random() * connections.length)];
        packets.push(new DataPacket(conn[0], conn[1]));
    }

    let cachedConnections = [];
    let connUpdateTimer = 0;

    function animateBackground() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        drawHexGrid();

        connUpdateTimer++;
        if (connUpdateTimer % 30 === 0) {
            cachedConnections = getNodeConnections();
        }

        drawConnections(cachedConnections);

        nodes.forEach(n => { n.update(); n.draw(); });

        packetTimer++;
        if (packetTimer % 12 === 0) {
            spawnPacket(cachedConnections);
        }

        for (let i = packets.length - 1; i >= 0; i--) {
            packets[i].update();
            if (!packets[i].alive) packets.splice(i, 1);
            else packets[i].draw();
        }

        requestAnimationFrame(animateBackground);
    }
    animateBackground();

    window.addEventListener('resize', () => {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    });

    document.querySelectorAll('.magnetic-btn').forEach(btn => {
        btn.addEventListener('mousemove', (e) => {
            const rect = btn.getBoundingClientRect();
            const x = e.clientX - rect.left - rect.width / 2;
            const y = e.clientY - rect.top - rect.height / 2;
            btn.style.transform = `translate(${x * 0.25}px, ${y * 0.25}px)`;
        });

        btn.addEventListener('mouseleave', () => {
            btn.style.transform = 'translate(0, 0)';
        });
    });

    document.querySelectorAll('.tilt-card').forEach(card => {
        card.addEventListener('mousemove', (e) => {
            const rect = card.getBoundingClientRect();
            const x = (e.clientX - rect.left) / rect.width;
            const y = (e.clientY - rect.top) / rect.height;
            const rotateX = (y - 0.5) * -8;
            const rotateY = (x - 0.5) * 8;
            card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-4px) scale(1.01)`;
        });

        card.addEventListener('mouseleave', () => {
            card.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0px) scale(1)';
        });
    });

    document.querySelectorAll('.card-spotlight').forEach(spot => {
        const card = spot.parentElement;
        card.addEventListener('mousemove', (e) => {
            const rect = card.getBoundingClientRect();
            spot.style.setProperty('--spotlight-x', (e.clientX - rect.left) + 'px');
            spot.style.setProperty('--spotlight-y', (e.clientY - rect.top) + 'px');
        });
    });

    const typingElement = document.getElementById('typing-text');
    const phrases = [
        'ssh root@production',
        'docker compose up -d',
        'go build -o server',
        'python automate.py',
        'notepro exec --all status'
    ];
    let phraseIndex = 0;
    let charIndex = 0;
    let isDeleting = false;
    let typeSpeed = 80;

    function type() {
        const currentPhrase = phrases[phraseIndex];

        if (isDeleting) {
            typingElement.textContent = currentPhrase.substring(0, charIndex - 1);
            charIndex--;
            typeSpeed = 40;
        } else {
            typingElement.textContent = currentPhrase.substring(0, charIndex + 1);
            charIndex++;
            typeSpeed = 80;
        }

        if (!isDeleting && charIndex === currentPhrase.length) {
            isDeleting = true;
            typeSpeed = 2000;
        } else if (isDeleting && charIndex === 0) {
            isDeleting = false;
            phraseIndex = (phraseIndex + 1) % phrases.length;
            typeSpeed = 400;
        }

        setTimeout(type, typeSpeed);
    }

    type();

    const revealObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('active');
            }
        });
    }, { threshold: 0.1 });

    document.querySelectorAll('.reveal').forEach(el => {
        revealObserver.observe(el);
    });

    function animateCounters() {
        document.querySelectorAll('.stat-number').forEach(counter => {
            const target = parseInt(counter.getAttribute('data-target'));
            const suffix = counter.getAttribute('data-suffix') || '';
            const duration = 2000;
            const start = performance.now();

            function update(currentTime) {
                const elapsed = currentTime - start;
                const progress = Math.min(elapsed / duration, 1);
                const eased = 1 - Math.pow(1 - progress, 4);
                const current = Math.floor(eased * target);
                counter.textContent = current + suffix;

                if (progress < 1) {
                    requestAnimationFrame(update);
                }
            }

            requestAnimationFrame(update);
        });
    }

    const statsSection = document.querySelector('.hero-stats');
    const statsObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                animateCounters();
                statsObserver.unobserve(entry.target);
            }
        });
    }, { threshold: 0.5 });

    statsObserver.observe(statsSection);

    const header = document.querySelector('header');

    window.addEventListener('scroll', () => {
        const scrollTop = window.scrollY;
        const docHeight = document.documentElement.scrollHeight - window.innerHeight;
        const scrollPercent = (scrollTop / docHeight) * 100;
        scrollProgress.style.width = scrollPercent + '%';

        if (scrollTop > 50) {
            header.classList.add('scrolled');
        } else {
            header.classList.remove('scrolled');
        }
    });

    const mobileToggle = document.getElementById('mobile-toggle');
    const navLinks = document.querySelector('.nav-links');

    mobileToggle.addEventListener('click', () => {
        navLinks.classList.toggle('open');
        mobileToggle.classList.toggle('active');
    });

    navLinks.querySelectorAll('a').forEach(link => {
        link.addEventListener('click', () => {
            navLinks.classList.remove('open');
            mobileToggle.classList.remove('active');
        });
    });

    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', (e) => {
            e.preventDefault();
            const target = document.querySelector(anchor.getAttribute('href'));
            if (target) {
                target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        });
    });

    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';

    function scrambleText(el, originalText) {
        let iteration = 0;
        const length = originalText.length;

        function update() {
            let result = '';
            for (let i = 0; i < length; i++) {
                if (i < iteration) {
                    result += originalText[i];
                } else {
                    result += chars[Math.floor(Math.random() * chars.length)];
                }
            }
            el.textContent = result;
            iteration += 1 / 2;

            if (iteration <= length) {
                requestAnimationFrame(update);
            }
        }

        update();
    }

    const titleLines = document.querySelectorAll('.title-line');
    titleLines.forEach(line => {
        const text = line.textContent;
        line.textContent = '';
        line.style.opacity = '0';
        line.style.transform = 'translateY(40px)';

        const delay = parseInt(line.getAttribute('data-delay') || '0') * 100;

        setTimeout(() => {
            line.style.transition = 'opacity 0.1s, transform 0.1s';
            line.style.opacity = '1';
            line.style.transform = 'translateY(0)';
            scrambleText(line, text);
        }, delay + 1500);
    });

    function animateLoader() {
        const percent = document.querySelector('.loader-percent');
        const duration = 1400;
        const start = performance.now();

        function update(currentTime) {
            const elapsed = currentTime - start;
            const progress = Math.min(elapsed / duration, 1);
            const value = Math.floor(progress * 100);
            if (percent) percent.textContent = value + '%';
            if (progress < 1) requestAnimationFrame(update);
        }

        requestAnimationFrame(update);
    }

    animateLoader();

    setTimeout(() => {
        loader.classList.add('done');
    }, 1500);

    function parallax() {
        const scrollY = window.scrollY;
        const heroOrbs = document.querySelectorAll('.orb');
        heroOrbs.forEach((orb, i) => {
            const speed = (i + 1) * 0.03;
            orb.style.transform = `translateY(${scrollY * speed}px)`;
        });

        const scrollIndicator = document.querySelector('.scroll-indicator');
        if (scrollIndicator) {
            scrollIndicator.style.opacity = Math.max(0, 1 - scrollY / 400);
        }
    }

    window.addEventListener('scroll', parallax);

    let lastTime = 0;
    function cursorColorShift(time) {
        if (time - lastTime > 3000) {
            lastTime = time;
            const hue = (time / 50) % 360;
            cursor.style.background = `hsl(${hue}, 100%, 60%)`;
            cursorTrail.style.borderColor = `hsla(${hue}, 100%, 60%, 0.15)`;
        }
        requestAnimationFrame(cursorColorShift);
    }
    requestAnimationFrame(cursorColorShift);
});
