/* ============================================================
   CHORÉGRAPHIE DU DÉFILEMENT
   ============================================================
   Quatre choses, toutes liées à la position dans la page :

   1. le découpage des titres en mots, puis leur montée ;
   2. la révélation des blocs de contenu, en cascade ;
   3. la parallaxe des images ;
   4. les deux indicateurs de la barre : la progression et la
      section active.

   Le fichier fonctionne sans GSAP. Si la librairie n'a pas pu
   être chargée, un IntersectionObserver prend le relais pour les
   révélations et la parallaxe est abandonnée. Le site perd son
   raffinement, pas son contenu.
   ============================================================ */

(function () {
    'use strict';

    var racine = document.documentElement;
    var mouvementReduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var gsapDispo = typeof window.gsap !== 'undefined'
                 && typeof window.ScrollTrigger !== 'undefined';

    if (gsapDispo) {
        window.gsap.registerPlugin(window.ScrollTrigger);
    }

    /* ========================================================
       1. DÉCOUPAGE DES TITRES EN MOTS
       ========================================================
       On n'utilise pas de librairie pour ça : vingt lignes
       suffisent, et on garde la main sur le balisage produit,
       ce qui compte pour l'accessibilité.

       Chaque mot devient :
           <span class="mot"><span>Projets</span></span>

       L'enveloppe porte le masque (overflow: hidden en CSS),
       l'enfant porte le déplacement. Le texte lu par un lecteur
       d'écran est inchangé : ce sont les mêmes caractères, dans
       le même ordre, sans espace perdu — l'espace est réinséré
       entre les enveloppes.

       On ne descend pas jusqu'à la lettre : sur un titre de
       cinq mots, cela produirait quarante éléments animés pour
       un gain visuel nul, et hacherait la lecture vocale sur
       certains lecteurs d'écran. */
    function decouperEnMots(element) {
        if (!element || element.dataset.decoupe === 'oui') { return []; }

        var mots = element.textContent.trim().split(/\s+/);
        var fragment = document.createDocumentFragment();
        var enveloppes = [];

        mots.forEach(function (mot, index) {
            var enveloppe = document.createElement('span');
            enveloppe.className = 'mot';

            var interieur = document.createElement('span');
            /* textContent et non innerHTML : le texte vient du
               document, mais la règle vaut partout. */
            interieur.textContent = mot;

            enveloppe.appendChild(interieur);
            fragment.appendChild(enveloppe);

            if (index < mots.length - 1) {
                fragment.appendChild(document.createTextNode(' '));
            }

            enveloppes.push(interieur);
        });

        element.textContent = '';
        element.appendChild(fragment);
        element.dataset.decoupe = 'oui';

        return enveloppes;
    }

    /* ========================================================
       2. RÉVÉLATIONS
       ======================================================== */

    /* Repli sans GSAP : un IntersectionObserver qui retire les
       styles de départ. La transition est portée par le CSS. */
    function revelerSansGsap() {
        var blocs = document.querySelectorAll('.reveler, [data-titre-anime]');

        if (!('IntersectionObserver' in window)) {
            blocs.forEach(function (bloc) { montrer(bloc); });
            return;
        }

        var observateur = new IntersectionObserver(function (entrees) {
            entrees.forEach(function (entree) {
                if (!entree.isIntersecting) { return; }
                montrer(entree.target);
                observateur.unobserve(entree.target);
            });
        }, { rootMargin: '0px 0px -12% 0px' });

        blocs.forEach(function (bloc) { observateur.observe(bloc); });

        function montrer(bloc) {
            bloc.style.transition = 'opacity 0.9s cubic-bezier(0.16,1,0.3,1),'
                                  + ' transform 0.9s cubic-bezier(0.16,1,0.3,1)';
            bloc.style.opacity = '1';
            bloc.style.transform = 'none';

            bloc.querySelectorAll('.mot > span').forEach(function (mot) {
                mot.style.transition = 'transform 0.9s cubic-bezier(0.16,1,0.3,1)';
                mot.style.transform = 'none';
            });
        }
    }

    /* Avec GSAP : chaque bloc a son propre déclencheur, ce qui
       évite de maintenir une liste de positions en JavaScript.
       ScrollTrigger recalcule tout seul au redimensionnement. */
    function revelerAvecGsap() {
        var gsap = window.gsap;

        /* --- Les titres, mot par mot ------------------------- */
        document.querySelectorAll('[data-titre-anime]').forEach(function (titre) {
            var mots = decouperEnMots(titre);
            if (!mots.length) { return; }

            gsap.set(titre, { opacity: 1 });

            /* Le CSS pose le décalage de départ en pourcentage
               (translateY(105%)) pour que les mots soient déjà
               cachés au premier affichage, avant que ce script ne
               tourne.

               GSAP lit ce décalage dans la matrice calculée, donc
               en PIXELS, et le range dans sa propriété `y`. Si on
               se contente d'animer `yPercent` vers 0, la
               composante `y` en pixels reste en place et s'ajoute :
               les mots ne remontent jamais.

               D'où le `y: 0` explicite aux deux bouts, qui vide la
               composante en pixels et laisse `yPercent` seul
               maître du déplacement. */
            gsap.fromTo(mots, {
                yPercent: 105,
                y: 0
            }, {
                yPercent: 0,
                y: 0,
                duration: 1.1,
                ease: 'expo.out',
                /* Le décalage entre deux mots. 0,06 s : assez pour
                   que l'œil suive la vague, assez peu pour qu'un
                   titre de six mots reste une seule arrivée et non
                   six arrivées successives. */
                stagger: 0.06,
                scrollTrigger: {
                    trigger: titre,
                    start: 'top 88%',
                    once: true
                }
            });
        });

        /* --- Les blocs de contenu ---------------------------- */
        document.querySelectorAll('.reveler').forEach(function (bloc) {
            gsap.to(bloc, {
                opacity: 1,
                y: 0,
                x: 0,
                scale: 1,
                duration: 0.95,
                ease: 'expo.out',
                /* Le délai lu sur l'attribut : il permet de
                   décaler les éléments d'un même groupe depuis le
                   HTML, sans écrire une règle JavaScript par
                   section. */
                delay: parseFloat(bloc.dataset.retard || 0),
                scrollTrigger: {
                    trigger: bloc,
                    start: 'top 90%',
                    once: true
                },
                onComplete: function () {
                    /* On libère la couche GPU une fois l'animation
                       terminée : la garder sur quarante éléments
                       coûte plus cher que l'animation. */
                    bloc.classList.add('reveler--fini');
                }
            });
        });

        /* --- Parallaxe --------------------------------------- */
        document.querySelectorAll('.parallaxe').forEach(function (image) {
            gsap.fromTo(image,
                { yPercent: -4 },
                {
                    yPercent: 4,
                    ease: 'none',
                    scrollTrigger: {
                        trigger: image.closest('figure, .carte-media, .apropos-portrait') || image,
                        start: 'top bottom',
                        end: 'bottom top',
                        /* scrub : l'animation suit la molette au
                           lieu de se jouer d'un bloc. La valeur
                           est un temps de rattrapage, qui évite
                           que l'image colle au pixel près. */
                        scrub: 0.6
                    }
                });
        });
    }

    /* ========================================================
       3. PROGRESSION ET SECTION ACTIVE
       ======================================================== */

    /* La barre de progression. On écrit une variable CSS plutôt
       qu'une largeur : le CSS applique un scaleX, qui se compose
       sur le GPU sans recalculer la mise en page.

       Lire scrollHeight à chaque image forcerait au contraire le
       navigateur à recalculer la page entière. On le lit donc une
       seule fois, et on le relit au redimensionnement. */
    function suivreLaProgression() {
        var barre = document.querySelector('.progression');
        if (!barre) { return; }

        var course = 0;
        var enAttente = false;

        function mesurer() {
            course = document.documentElement.scrollHeight - window.innerHeight;
        }

        function peindre() {
            enAttente = false;
            var avancement = course > 0 ? Math.min(1, window.scrollY / course) : 0;
            barre.style.setProperty('--avancement', avancement.toFixed(4));
        }

        function auDefilement() {
            if (enAttente) { return; }
            enAttente = true;
            requestAnimationFrame(peindre);
        }

        mesurer();
        peindre();

        window.addEventListener('scroll', auDefilement, { passive: true });
        window.addEventListener('resize', function () {
            mesurer();
            auDefilement();
        }, { passive: true });
    }

    /* La section active dans la barre. Un IntersectionObserver
       plutôt qu'un calcul de position au défilement : le
       navigateur fait le travail, et aucune lecture de mise en
       page n'a lieu pendant le scroll.

       La bande de détection est volontairement étroite et placée
       au tiers supérieur de l'écran : c'est là que se trouve ce
       qu'on est en train de lire. */
    function suivreLaSectionActive() {
        var liens = document.querySelectorAll('.barre-liens a[href^="#"]');
        if (!liens.length || !('IntersectionObserver' in window)) { return; }

        var parAncre = {};
        var sections = [];

        liens.forEach(function (lien) {
            var ancre = lien.getAttribute('href');
            var section = document.querySelector(ancre);
            if (!section) { return; }
            parAncre[ancre] = lien;
            sections.push(section);
        });

        var visibles = new Set();

        var observateur = new IntersectionObserver(function (entrees) {
            entrees.forEach(function (entree) {
                if (entree.isIntersecting) {
                    visibles.add(entree.target.id);
                } else {
                    visibles.delete(entree.target.id);
                }
            });

            /* Si plusieurs sections traversent la bande, on garde
               la première dans l'ordre du document : c'est celle
               qu'on vient d'atteindre. */
            var actif = null;
            sections.forEach(function (section) {
                if (actif === null && visibles.has(section.id)) {
                    actif = section.id;
                }
            });

            liens.forEach(function (lien) {
                var estActif = actif !== null && lien.getAttribute('href') === '#' + actif;
                if (estActif) {
                    lien.setAttribute('aria-current', 'true');
                } else {
                    lien.removeAttribute('aria-current');
                }
            });
        }, {
            /* Une bande horizontale entre 20 % et 55 % de la
               hauteur de l'écran. */
            rootMargin: '-20% 0px -45% 0px',
            threshold: 0
        });

        sections.forEach(function (section) { observateur.observe(section); });
    }

    /* ========================================================
       MISE EN ROUTE
       ======================================================== */

    /* Mouvement réduit : on ne joue rien. Les blocs sont rendus
       visibles immédiatement, dans leur état final. Le CSS en
       fait déjà autant de son côté ; cette ligne couvre le cas
       où GSAP aurait eu le temps de poser ses propres styles. */
    if (mouvementReduit) {
        racine.classList.add('sans-mouvement');
        document.querySelectorAll('.reveler').forEach(function (bloc) {
            bloc.style.opacity = '1';
            bloc.style.transform = 'none';
        });
    } else if (gsapDispo) {
        revelerAvecGsap();
    } else {
        revelerSansGsap();
    }

    suivreLaProgression();
    suivreLaSectionActive();

    /* Les polices arrivent après le premier rendu et changent la
       hauteur des titres : sans ce recalcul, tous les
       déclencheurs de ScrollTrigger seraient décalés de quelques
       dizaines de pixels sur le reste de la page. */
    if (gsapDispo && document.fonts && document.fonts.ready) {
        document.fonts.ready.then(function () {
            window.ScrollTrigger.refresh();
        });
    }
}());
