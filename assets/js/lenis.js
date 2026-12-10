/* ============================================================
   DÉFILEMENT AMORTI
   ============================================================
   Lenis remplace le défilement natif par un défilement amorti :
   la page continue de glisser une fraction de seconde après que
   la molette s'est arrêtée. C'est ce qui donne le rythme lent du
   site.

   Ce fichier est le SEUL à connaître Lenis. Les autres fichiers
   passent par `window.defilement`, qui expose trois méthodes
   stables (vers, arreter, reprendre). Si demain on change de
   librairie, seul ce fichier bouge.

   Il doit être chargé avant scroll.js : ScrollTrigger a besoin
   de savoir qui pilote le défilement avant de poser ses
   déclencheurs.
   ============================================================ */

(function () {
    'use strict';

    var racine = document.documentElement;

    /* La préférence système « réduire les animations ». On ne la
       lit qu'une fois au chargement : changer ce réglage en cours
       de route est assez rare pour qu'un rechargement soit une
       réponse acceptable, et écouter le changement obligerait à
       pouvoir démonter proprement toute la chorégraphie. */
    var mouvementReduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* Repli : si Lenis n'a pas pu être chargé (CDN injoignable)
       ou si l'utilisateur demande moins de mouvement, on expose
       la même interface au-dessus du défilement natif. Le reste
       du site n'a pas à savoir lequel des deux tourne. */
    function replierSurLeNatif() {
        window.defilement = {
            actif: false,
            vers: function (cible, options) {
                var element = typeof cible === 'string'
                    ? document.querySelector(cible)
                    : cible;

                if (!element && cible !== 0) { return; }

                var haut = cible === 0 ? 0 : element.getBoundingClientRect().top + window.scrollY;
                var decalage = (options && options.decalage) || 0;

                window.scrollTo({
                    top: haut + decalage,
                    behavior: mouvementReduit ? 'auto' : 'smooth'
                });
            },
            arreter: function () {
                /* Utilisé quand une modale s'ouvre : on fige la page
                   derrière. overflow: hidden sur <html> suffit. */
                racine.style.overflow = 'hidden';
            },
            reprendre: function () {
                racine.style.overflow = '';
            }
        };
    }

    if (mouvementReduit || typeof window.Lenis !== 'function') {
        replierSurLeNatif();
        return;
    }

    /* --------------------------------------------------------
       Mise en route
       --------------------------------------------------------
       duration      : durée de l'amortissement, en secondes.
                       0,9 s donne une glisse nette sans donner
                       l'impression que la page résiste.
       easing        : la même courbe que le CSS (--courbe), mais
                       exprimée en fonction : une exponentielle
                       qui part fort et arrive en douceur.
       touchMultiplier : sur écran tactile, le doigt donne déjà
                       un élan ; on n'amortit pas par-dessus,
                       sinon le geste paraît mou. */
    var lenis = new window.Lenis({
        duration: 0.9,
        easing: function (t) { return Math.min(1, 1.001 - Math.pow(2, -10 * t)); },
        smoothWheel: true,
        touchMultiplier: 1.6,
        /* Lenis pose lui-même la classe .lenis sur <html>, ce qui
           neutralise `scroll-behavior: smooth` du CSS : sans cela
           deux amortissements se superposent. */
        autoRaf: false
    });

    /* --------------------------------------------------------
       La boucle d'animation
       --------------------------------------------------------
       GSAP possède déjà une boucle requestAnimationFrame. Lui
       confier Lenis évite d'en faire tourner deux en parallèle,
       qui se réveilleraient à des moments légèrement différents
       et feraient vibrer les éléments synchronisés au scroll.

       Si GSAP n'est pas là, on retombe sur notre propre boucle. */
    if (window.gsap && window.ScrollTrigger) {
        window.gsap.ticker.add(function (temps) {
            /* Le ticker compte en secondes, Lenis attend des
               millisecondes. */
            lenis.raf(temps * 1000);
        });

        /* GSAP lisse lui-même les écarts entre images. Ce lissage
           est utile pour une animation isolée, néfaste pour un
           défilement : il ajoute un retard par-dessus celui de
           Lenis. */
        window.gsap.ticker.lagSmoothing(0);

        /* ScrollTrigger doit recalculer ses repères à chaque pas
           de Lenis, sinon il lit la position native du document,
           qui n'est plus celle qu'on voit. */
        lenis.on('scroll', window.ScrollTrigger.update);
    } else {
        requestAnimationFrame(function boucle(temps) {
            lenis.raf(temps);
            requestAnimationFrame(boucle);
        });
    }

    /* --------------------------------------------------------
       Interface commune
       -------------------------------------------------------- */
    window.defilement = {
        actif: true,
        instance: lenis,
        vers: function (cible, options) {
            lenis.scrollTo(cible, {
                offset: (options && options.decalage) || 0,
                duration: (options && options.duree) || 1.1
            });
        },
        arreter: function () { lenis.stop(); },
        reprendre: function () { lenis.start(); }
    };

    /* --------------------------------------------------------
       Les liens d'ancre
       --------------------------------------------------------
       Un lien #section déclenche le défilement natif, que Lenis
       ne contrôle pas : on l'intercepte pour que la glisse soit
       la même partout.

       Le décalage négatif compense la hauteur de la barre
       flottante, qui recouvrirait sinon le début de la section.

       On met quand même à jour l'adresse dans la barre du
       navigateur : le lien reste partageable. */
    document.addEventListener('click', function (evenement) {
        var lien = evenement.target.closest('a[href^="#"]');
        if (!lien) { return; }

        /* Le lien « Me contacter » pointe sur #contact pour rester
           utilisable sans JavaScript, mais ouvre la modale quand le
           JavaScript est là. On le laisse à interactions.js, sinon
           la page irait aussi se poser sur la section. */
        if (lien.hasAttribute('data-ouvre-modale')) { return; }

        var ancre = lien.getAttribute('href');
        if (!ancre || ancre === '#') { return; }

        var cible = document.querySelector(ancre);
        if (!cible) { return; }

        evenement.preventDefault();
        window.defilement.vers(cible, { decalage: -96 });
        history.pushState(null, '', ancre);

        /* Le focus doit suivre le regard : sans cela, la touche
           Tab repartirait du haut de la page après un saut
           d'ancre. tabindex="-1" est posé dans le HTML sur les
           sections ciblées. */
        cible.focus({ preventScroll: true });
    });
}());
