/* ============================================================
   INTERACTIONS DE CONTENU
   ============================================================
   L'accordéon des compétences, la modale de contact, et la
   copie de l'adresse e-mail.

   Chacun de ces trois éléments a un équivalent qui marche sans
   JavaScript : les panneaux de l'accordéon sont ouverts, la
   modale a son contenu en double dans la page, et l'adresse est
   un lien mailto avant d'être un bouton.
   ============================================================ */

(function () {
    'use strict';

    /* ========================================================
       ACCORDÉON DES COMPÉTENCES
       ========================================================
       L'état est porté par aria-expanded sur le bouton : c'est
       lui que lit un lecteur d'écran, et c'est lui que le CSS
       interroge pour tourner la croix. On ne tient donc pas un
       état en double dans une variable JavaScript.

       Le panneau est replié par `grid-template-rows: 0fr`, pas
       par `display: none` : la hauteur s'anime sans qu'on ait à
       la mesurer, et le contenu reste dans le DOM. On ajoute
       `inert` pour que le clavier ne puisse pas atteindre un
       panneau fermé. */
    function preparerAccordeon() {
        var boutons = document.querySelectorAll('.accordeon-bouton');
        if (!boutons.length) { return; }

        boutons.forEach(function (bouton, index) {
            var panneau = document.getElementById(bouton.getAttribute('aria-controls'));
            if (!panneau) { return; }

            /* La première catégorie est ouverte au chargement :
               un accordéon entièrement fermé ressemble à une
               section vide. */
            var ouvert = index === 0;
            appliquer(bouton, panneau, ouvert);

            bouton.addEventListener('click', function () {
                var etait = bouton.getAttribute('aria-expanded') === 'true';
                appliquer(bouton, panneau, !etait);
            });
        });

        function appliquer(bouton, panneau, ouvert) {
            bouton.setAttribute('aria-expanded', ouvert ? 'true' : 'false');
            panneau.dataset.ouvert = ouvert ? 'true' : 'false';

            if (ouvert) {
                panneau.removeAttribute('inert');
            } else {
                panneau.setAttribute('inert', '');
            }

            /* Ouvrir une catégorie change la hauteur de la page. */
            if (window.ScrollTrigger) {
                window.ScrollTrigger.refresh();
            }
        }
    }

    /* ========================================================
       MODALE DE CONTACT
       ========================================================
       <dialog> natif : le navigateur fournit le piégeage du
       focus, la fermeture par Échap, l'inertie de l'arrière-plan
       et le rôle ARIA. Il reste trois choses à faire à la main.

       1. Figer le défilement derrière la modale. Lenis continue
          sinon de faire glisser la page sous le panneau.
       2. Rendre le focus à l'élément qui a ouvert la modale.
       3. Fermer au clic sur le fond. Le ::backdrop n'est pas un
          élément : on compare les coordonnées du clic à la boîte
          du dialogue. */
    function preparerModale() {
        var modale = document.querySelector('.modale');
        if (!modale || typeof modale.showModal !== 'function') { return; }

        var ouvreurs = document.querySelectorAll('[data-ouvre-modale]');
        var declencheur = null;

        ouvreurs.forEach(function (bouton) {
            bouton.addEventListener('click', function (evenement) {
                evenement.preventDefault();
                declencheur = bouton;
                modale.showModal();

                if (window.defilement) { window.defilement.arreter(); }
            });
        });

        modale.addEventListener('close', function () {
            if (window.defilement) { window.defilement.reprendre(); }

            if (declencheur && document.contains(declencheur)) {
                declencheur.focus();
                declencheur = null;
            }
        });

        modale.querySelectorAll('[data-ferme-modale]').forEach(function (bouton) {
            bouton.addEventListener('click', function () { modale.close(); });
        });

        modale.addEventListener('click', function (evenement) {
            /* Un clic sur le contenu a pour cible un enfant du
               dialogue ; un clic sur le fond a pour cible le
               dialogue lui-même. La comparaison des coordonnées
               écarte le cas d'un clic sur le bord intérieur. */
            if (evenement.target !== modale) { return; }

            var boite = modale.getBoundingClientRect();
            var dedans = evenement.clientX >= boite.left
                      && evenement.clientX <= boite.right
                      && evenement.clientY >= boite.top
                      && evenement.clientY <= boite.bottom;

            if (!dedans) { modale.close(); }
        });
    }

    /* ========================================================
       COPIE DE L'ADRESSE
       ========================================================
       L'API Presse-papiers n'existe qu'en contexte sécurisé
       (https ou localhost) et peut être refusée par
       l'utilisateur. En cas d'échec, on sélectionne l'adresse à
       l'écran : il ne reste plus qu'à faire Ctrl+C, ce qui vaut
       mieux qu'un bouton qui ne fait rien.

       Le retour passe par une région aria-live : un lecteur
       d'écran annonce « Adresse copiée » au lieu de laisser
       croire que le bouton est inerte. */
    function preparerCopie() {
        var boutons = document.querySelectorAll('[data-copie]');

        boutons.forEach(function (bouton) {
            var retour = document.getElementById(bouton.dataset.retour);
            var minuteur = null;

            bouton.addEventListener('click', function () {
                var adresse = bouton.dataset.copie;

                function annoncer(texte) {
                    if (!retour) { return; }
                    retour.textContent = texte;
                    clearTimeout(minuteur);
                    minuteur = setTimeout(function () {
                        retour.textContent = '';
                    }, 2600);
                }

                if (navigator.clipboard && window.isSecureContext) {
                    navigator.clipboard.writeText(adresse).then(
                        function () { annoncer('Adresse copiée'); },
                        function () { selectionnerARepli(adresse, annoncer); }
                    );
                } else {
                    selectionnerARepli(adresse, annoncer);
                }
            });
        });

        function selectionnerARepli(adresse, annoncer) {
            var cible = document.querySelector('.email-adresse');

            if (cible && window.getSelection) {
                var plage = document.createRange();
                plage.selectNodeContents(cible);

                var selection = window.getSelection();
                selection.removeAllRanges();
                selection.addRange(plage);

                annoncer('Adresse sélectionnée — Ctrl + C pour la copier');
            } else {
                annoncer('Copie impossible : ' + adresse);
            }
        }
    }

    preparerAccordeon();
    preparerModale();
    preparerCopie();
}());
