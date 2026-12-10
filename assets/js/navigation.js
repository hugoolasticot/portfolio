/* ============================================================
   BARRE DE NAVIGATION
   ============================================================
   Tout ce qui vit dans la barre flottante : le menu déroulant
   sur petit écran, l'horloge, la bascule de thème, et le bouton
   de retour en haut.

   Aucun de ces comportements n'est indispensable à la lecture :
   sans JavaScript, les liens d'ancre fonctionnent, le thème
   suit le système, et l'horloge disparaît simplement.
   ============================================================ */

(function () {
    'use strict';

    var racine = document.documentElement;

    /* ========================================================
       MENU DÉROULANT
       ========================================================
       Le panneau n'est caché qu'à partir d'ici : si le JS ne
       tourne pas, les liens restent visibles et utilisables.
       C'est la raison pour laquelle l'attribut `hidden` est posé
       par le script et non écrit dans le HTML. */
    var burger  = document.querySelector('.barre-burger');
    var panneau = document.querySelector('.barre-liens');

    if (burger && panneau) {
        var etroit = window.matchMedia('(max-width: 940px)');

        function appliquerLargeur() {
            if (etroit.matches) {
                /* On referme en passant en petit écran, sinon le
                   panneau apparaîtrait déjà ouvert. */
                fermerMenu();
            } else {
                panneau.hidden = false;
                burger.setAttribute('aria-expanded', 'false');
            }
        }

        function ouvrirMenu() {
            panneau.hidden = false;
            burger.setAttribute('aria-expanded', 'true');
            burger.setAttribute('aria-label', 'Fermer le menu');
        }

        function fermerMenu() {
            panneau.hidden = true;
            burger.setAttribute('aria-expanded', 'false');
            burger.setAttribute('aria-label', 'Ouvrir le menu');
        }

        burger.addEventListener('click', function () {
            if (burger.getAttribute('aria-expanded') === 'true') {
                fermerMenu();
            } else {
                ouvrirMenu();
            }
        });

        /* Un clic sur un lien referme le menu : sur mobile, le
           panneau recouvre le haut de la section visée. */
        panneau.addEventListener('click', function (evenement) {
            if (evenement.target.closest('a') && etroit.matches) {
                fermerMenu();
            }
        });

        /* Échap referme, et le focus revient sur le bouton : sans
           ce retour, la touche Tab repartirait du début du
           document. */
        document.addEventListener('keydown', function (evenement) {
            if (evenement.key !== 'Escape') { return; }
            if (burger.getAttribute('aria-expanded') !== 'true') { return; }
            fermerMenu();
            burger.focus();
        });

        /* Un clic en dehors referme également. */
        document.addEventListener('click', function (evenement) {
            if (!etroit.matches) { return; }
            if (burger.getAttribute('aria-expanded') !== 'true') { return; }
            if (evenement.target.closest('.barre-pilule')) { return; }
            fermerMenu();
        });

        etroit.addEventListener('change', appliquerLargeur);
        appliquerLargeur();
    }

    /* ========================================================
       BASCULE DE THÈME
       ========================================================
       Le thème initial est posé par le script en ligne du
       <head>, avant le premier affichage, pour éviter l'éclair
       de thème clair. Ici on ne gère que le changement manuel et
       sa mémorisation.

       localStorage peut lever une exception (navigation privée
       stricte, cookies bloqués) : chaque accès est protégé. */
    var bascule = document.querySelector('.bascule-theme');

    if (bascule) {
        bascule.addEventListener('click', function () {
            var actuel = racine.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
            var suivant = actuel === 'dark' ? 'light' : 'dark';

            racine.setAttribute('data-theme', suivant);
            bascule.setAttribute('aria-label',
                suivant === 'dark'
                    ? 'Passer au thème clair'
                    : 'Passer au thème sombre');

            try {
                localStorage.setItem('theme', suivant);
            } catch (e) {
                /* Rien à faire : le choix vaudra pour cette visite. */
            }

            /* La couleur de la barre du navigateur sur mobile suit
               le thème choisi, pas seulement celui du système. */
            var meta = document.querySelector('meta[name="theme-color"]:not([media])');
            if (meta) {
                meta.setAttribute('content', suivant === 'dark' ? '#0E0D0C' : '#F2EFE8');
            }
        });
    }

    /* ========================================================
       HORLOGE LOCALE
       ========================================================
       Le détail vivant de la barre : l'heure qu'il est chez
       Hugo. Elle se met à jour toutes les secondes, mais on
       n'écrit dans le DOM que si le texte a changé — inutile de
       déclencher un repaint pour la même valeur.

       Le fuseau est explicite : un visiteur à Montréal voit
       l'heure de Paris, ce qui est tout l'intérêt. */
    var horloge = document.querySelector('[data-horloge]');

    if (horloge) {
        var format = new Intl.DateTimeFormat('fr-FR', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false,
            timeZone: 'Europe/Paris'
        });

        var dernier = '';

        function battre() {
            var texte = format.format(new Date());
            if (texte !== dernier) {
                dernier = texte;
                horloge.textContent = texte;
            }
        }

        battre();
        setInterval(battre, 1000);
    }

    /* ========================================================
       BARRE COMPACTE ET RETOUR EN HAUT
       ========================================================
       Deux états qui dépendent de la position : la barre prend
       une ombre plus marquée dès qu'on quitte le haut, et le
       bouton de retour apparaît après un écran et demi.

       Un seul écouteur de défilement pour les deux, étranglé par
       requestAnimationFrame : on ne lit la position qu'une fois
       par image, jamais à chaque événement. */
    var pilule   = document.querySelector('.barre-pilule');
    var versHaut = document.querySelector('.vers-haut');

    if (pilule || versHaut) {
        var enAttente = false;

        function evaluer() {
            enAttente = false;
            var y = window.scrollY;

            if (pilule) {
                pilule.classList.toggle('barre-pilule--compacte', y > 40);
            }

            if (versHaut) {
                versHaut.classList.toggle('vers-haut--visible', y > window.innerHeight * 1.5);
            }
        }

        window.addEventListener('scroll', function () {
            if (enAttente) { return; }
            enAttente = true;
            requestAnimationFrame(evaluer);
        }, { passive: true });

        evaluer();
    }

    if (versHaut) {
        versHaut.addEventListener('click', function () {
            /* On passe par l'interface commune : si Lenis tourne,
               la remontée est amortie comme le reste. */
            if (window.defilement) {
                window.defilement.vers(0);
            } else {
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }

            /* Le focus revient au début du document : indispensable
               pour que la navigation au clavier reparte du haut
               elle aussi. */
            var premier = document.querySelector('.barre-marque');
            if (premier) { premier.focus({ preventScroll: true }); }
        });
    }
}());
