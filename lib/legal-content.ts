import { LEGAL_PLACEHOLDERS, LEGAL_VERSIONS } from "@/lib/legal-config";

export type LegalDocId = "privacy" | "terms" | "community-rules";

export interface LegalSection {
  id: string;
  title: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface LegalDocument {
  id: LegalDocId;
  version: string;
  title: string;
  updatedLabel: string;
  intro: string;
  sections: LegalSection[];
}

export function getLegalDocument(id: LegalDocId, locale: string): LegalDocument {
  const isEn = locale === "en";
  const p = LEGAL_PLACEHOLDERS;

  if (id === "privacy") {
    if (isEn) {
      return {
        id: "privacy",
        version: LEGAL_VERSIONS.privacy,
        title: "Privacy Policy",
        updatedLabel: "Last updated: December 20, 2026 · Version 1.0",
        intro:
          "At Planoka, we want you to clearly know what data we use, why, and how you stay in control. This policy applies to the Planoka web application (website and installable app) and all related services.",
        sections: [
          {
            id: "controller",
            title: "1. Who is responsible for your data?",
            paragraphs: [
              `The data controller is ${p.brandName}, ${p.companyLegalName}, ${p.companyAddress}, ${p.city}, ${p.countryEn}.`,
              `Contact for any questions about your data: ${p.privacyEmail}.`,
            ],
          },
          {
            id: "data-collected",
            title: "2. Data we collect",
            paragraphs: [
              "Account data: name or display name, username, email address, profile photo, bio, city. If you sign up with a third-party service (such as Google), we receive the information it shares with us (name, email, photo). Your password is managed by our authentication provider: we do not have access to it.",
              "Content you publish: deals (title, description, category, city, photos or video, place address or location), comments, favorites, boosts, shares, follows, and reports.",
              "Preferences: interests, city, language, theme, notification preferences.",
              "Usage data: deals and pages viewed, interactions (boosts, favorites, shares, comments), video watch duration, searches. This is used to personalize your feed and improve the app.",
              "Technical data: device and browser type, language, IP address, security logs, and, if you enable notifications, your device push subscription identifier.",
              "Location: only if you allow it (“near me” map, adding a deal's location). We do not track your location continuously.",
            ],
          },
          {
            id: "purposes",
            title: "3. Why we use your data",
            paragraphs: [
              "We rely on: performance of the service you requested, your consent (notifications, location), our legitimate interest (security, service improvement), and our legal obligations.",
            ],
            bullets: [
              "Provide the service: create your account, display and publish deals, manage your favorites and follows.",
              "Personalize your experience: recommend deals based on your interests, city, and interactions.",
              "Notify you: new followers, boosts, new deals in your categories, moderation results for your deals (according to your preferences).",
              "Ensure safety and moderation: prevent abuse, fraud, and prohibited content; process reports.",
              "Improve Planoka: usage statistics, bug fixes, feature development.",
              "Comply with our legal obligations.",
            ],
          },
          {
            id: "personalization",
            title: "4. Feed personalization",
            paragraphs: [
              "Your feed and recommendations are automatically ranked based on your interests, city, deal freshness and popularity, and your interactions. This personalization has no legal effect on you. You can update your interests at any time in settings.",
            ],
          },
          {
            id: "public-private",
            title: "5. What is public and what is not",
            paragraphs: [
              "Public: your name or display name, username, photo, bio, deals you publish (once approved), your comments, and associated counters (boosts, followers).",
              "Never public: your email address, preferences and settings, favorites, notification identifiers, personal location, and technical data.",
            ],
          },
          {
            id: "sharing",
            title: "6. Who we share your data with",
            paragraphs: [
              "We do not sell your personal data. We share it only with service providers that help us operate Planoka:",
              "These providers may process data outside Cameroon (for example in the European Union or the United States). We ensure they provide appropriate safeguards. We may also disclose data to authorities when required by law.",
            ],
            bullets: [
              "Hosting and infrastructure: Vercel;",
              "Account authentication: Clerk;",
              "Photo and video storage and delivery: Cloudinary;",
              "Email delivery: Resend;",
              "Maps: OpenStreetMap;",
              "Push notifications: browser and OS services (Google, Apple, Mozilla, Microsoft depending on your device).",
            ],
          },
          {
            id: "retention",
            title: "7. How long we keep your data",
            paragraphs: [],
            bullets: [
              "Active account: as long as your account exists.",
              `Account deletion: your personal data is deleted or anonymized within ${p.retentionAccountDeletionEn}, except where the law requires retention. Backups are purged within ${p.retentionBackupsEn}.`,
              `Detailed usage data (view events): ${p.retentionUsageEventsEn}, then aggregated statistics not linked to you.`,
              `Security logs: ${p.retentionSecurityLogsEn}.`,
            ],
          },
          {
            id: "rights",
            title: "8. Your rights",
            paragraphs: [
              "You may at any time: access your data, rectify it, delete it, object to certain processing, request restriction, receive your data in a standard format, and withdraw your consent (notifications, location).",
              `How to exercise them: in the app settings (edit profile, delete account) or by writing to ${p.privacyEmail}. We respond within ${p.rightsResponseEn}. You may also contact the competent data protection authority in Cameroon ${p.dataAuthority}.`,
            ],
          },
          {
            id: "notifications",
            title: "9. Notifications",
            paragraphs: [
              "Push notifications are optional. You choose notification types in settings and can disable them at any time in the app or in your browser/phone settings. On iPhone, they are only available when Planoka is installed on your Home Screen.",
            ],
          },
          {
            id: "cookies",
            title: "10. Cookies and local storage",
            paragraphs: [
              "We only use what is necessary for operation: login session, language, theme, recent search history, and app cache for offline mode. Planoka does not use advertising cookies. If we ever add audience measurement tools, we will ask for your consent where required by law.",
            ],
          },
          {
            id: "security",
            title: "11. Security",
            paragraphs: [
              "We protect your data using encrypted connections (HTTPS), access controls, role separation, and access monitoring. No system is infallible: in the event of a data incident affecting you, we will notify you and the competent authorities as required by law.",
            ],
          },
          {
            id: "minors",
            title: "12. Minors",
            paragraphs: [
              "Planoka is reserved for individuals aged at least 15. Between 15 and 18, the consent of a parent or legal guardian is required. If we learn that an account was created below this age, we delete it.",
            ],
          },
          {
            id: "changes",
            title: "13. Changes to this policy",
            paragraphs: [
              "We may update this policy. For material changes, we will notify you in the app and, if necessary, ask you to accept it again. The version and date at the top indicate the latest update.",
            ],
          },
          {
            id: "contact",
            title: "14. Contact us",
            paragraphs: [`${p.brandName}, ${p.city}, ${p.countryEn} — ${p.supportEmail}`],
          },
        ],
      };
    }

    return {
      id: "privacy",
      version: LEGAL_VERSIONS.privacy,
      title: "Politique de confidentialité",
      updatedLabel: "Dernière mise à jour : 20 décembre 2026 · Version 1.0",
      intro:
        "Chez Planoka, nous voulons que vous sachiez clairement quelles données nous utilisons, pourquoi, et comment vous gardez le contrôle. Cette politique s'applique à l'application web Planoka (site et application installable) et à tous les services qui y sont liés.",
      sections: [
        {
          id: "controller",
          title: "1. Qui est responsable de vos données ?",
          paragraphs: [
            `Le responsable du traitement est ${p.brandName}, ${p.companyLegalName}, ${p.companyAddress}, ${p.city}, ${p.country}.`,
            `Contact pour toute question sur vos données : ${p.privacyEmail}.`,
          ],
        },
        {
          id: "data-collected",
          title: "2. Les données que nous collectons",
          paragraphs: [
            "Données de compte : nom ou pseudo, nom d'utilisateur, adresse e-mail, photo de profil, biographie, ville. Si vous vous inscrivez avec un service tiers (par exemple Google), nous recevons les informations qu'il nous transmet (nom, e-mail, photo). Votre mot de passe est géré par notre prestataire d'authentification : nous n'y avons pas accès.",
            "Contenus que vous publiez : plans (titre, description, catégorie, ville, photos ou vidéo, adresse ou position du lieu), commentaires, favoris, boosts, partages, abonnements et signalements.",
            "Préférences : centres d'intérêt, ville, langue, thème, préférences de notifications.",
            "Données d'utilisation : plans et pages consultés, interactions (boosts, favoris, partages, commentaires), durée de visionnage des vidéos, recherches. Elles servent à personnaliser votre fil et à améliorer l'application.",
            "Données techniques : type d'appareil et de navigateur, langue, adresse IP, journaux de sécurité, et, si vous activez les notifications, l'identifiant d'abonnement de votre appareil.",
            "Localisation : uniquement si vous l'autorisez (carte « près de moi », ajout de la position d'un plan). Nous ne suivons pas votre position en continu.",
          ],
        },
        {
          id: "purposes",
          title: "3. Pourquoi nous utilisons vos données",
          paragraphs: [
            "Nous nous appuyons sur : l'exécution du service que vous avez demandé, votre consentement (notifications, localisation), notre intérêt légitime (sécurité, amélioration du service) et nos obligations légales.",
          ],
          bullets: [
            "Fournir le service : créer votre compte, afficher et publier des plans, gérer vos favoris et abonnements.",
            "Personnaliser votre expérience : recommander des plans selon vos intérêts, votre ville et vos interactions.",
            "Vous notifier : nouveaux abonnés, boosts, nouveaux plans dans vos catégories, résultat de modération de vos plans (selon vos préférences).",
            "Assurer la sécurité et la modération : prévenir les abus, les fraudes et les contenus interdits, traiter les signalements.",
            "Améliorer Planoka : statistiques d'usage, correction de bugs, évolution des fonctionnalités.",
            "Respecter nos obligations légales.",
          ],
        },
        {
          id: "personalization",
          title: "4. Personnalisation de votre fil",
          paragraphs: [
            "Votre fil et les recommandations sont classés automatiquement à partir de vos centres d'intérêt, de votre ville, de la fraîcheur et de la popularité des plans, et de vos interactions. Cette personnalisation n'a pas d'effet juridique sur vous. Vous pouvez modifier vos centres d'intérêt à tout moment dans les paramètres.",
          ],
        },
        {
          id: "public-private",
          title: "5. Ce qui est public et ce qui ne l'est pas",
          paragraphs: [
            "Public : votre nom ou pseudo, nom d'utilisateur, photo, biographie, les plans que vous publiez (une fois validés), vos commentaires et les compteurs associés (boosts, abonnés).",
            "Jamais public : votre adresse e-mail, vos préférences et paramètres, vos favoris, vos identifiants de notification, votre position personnelle et vos données techniques.",
          ],
        },
        {
          id: "sharing",
          title: "6. Avec qui nous partageons vos données",
          paragraphs: [
            "Nous ne vendons pas vos données personnelles. Nous les partageons uniquement avec des prestataires qui nous aident à faire fonctionner Planoka :",
            "Ces prestataires peuvent traiter des données en dehors du Cameroun (par exemple dans l'Union européenne ou aux États-Unis). Nous veillons à ce qu'ils offrent des garanties de protection adaptées. Nous pouvons également communiquer des données aux autorités lorsque la loi l'exige.",
          ],
          bullets: [
            "hébergement et infrastructure : Vercel ;",
            "authentification des comptes : Clerk ;",
            "stockage et diffusion des photos et vidéos : Cloudinary ;",
            "envoi d'e-mails : Resend ;",
            "cartographie : OpenStreetMap ;",
            "notifications push : services des navigateurs et des systèmes (Google, Apple, Mozilla, Microsoft selon votre appareil).",
          ],
        },
        {
          id: "retention",
          title: "7. Combien de temps nous les conservons",
          paragraphs: [],
          bullets: [
            "Compte actif : tant que votre compte existe.",
            `Suppression du compte : vos données personnelles sont supprimées ou anonymisées sous ${p.retentionAccountDeletionFr}, sauf celles que la loi nous oblige à conserver. Les sauvegardes sont purgées sous ${p.retentionBackupsFr}.`,
            `Données d'usage détaillées (événements de consultation) : ${p.retentionUsageEventsFr}, puis statistiques agrégées sans lien avec vous.`,
            `Journaux de sécurité : ${p.retentionSecurityLogsFr}.`,
          ],
        },
        {
          id: "rights",
          title: "8. Vos droits",
          paragraphs: [
            "Vous pouvez à tout moment : accéder à vos données, les rectifier, les supprimer, vous opposer à certains traitements, demander leur limitation, récupérer vos données dans un format courant, et retirer votre consentement (notifications, localisation).",
            `Comment faire : depuis les paramètres de l'application (modification du profil, suppression du compte) ou en écrivant à ${p.privacyEmail}. Nous répondons sous ${p.rightsResponseFr}. Vous pouvez aussi saisir l'autorité compétente en matière de protection des données personnelles au Cameroun ${p.dataAuthority}.`,
          ],
        },
        {
          id: "notifications",
          title: "9. Notifications",
          paragraphs: [
            "Les notifications push sont facultatives. Vous choisissez les types de notifications dans les paramètres et pouvez les désactiver à tout moment, dans l'application ou dans les réglages de votre navigateur ou de votre téléphone. Sur iPhone, elles ne sont disponibles que si Planoka est installée sur l'écran d'accueil.",
          ],
        },
        {
          id: "cookies",
          title: "10. Cookies et stockage local",
          paragraphs: [
            "Nous utilisons uniquement ce qui est nécessaire au fonctionnement : session de connexion, langue, thème, mémoire des recherches récentes, et cache de l'application pour le mode hors ligne. Planoka n'utilise pas de cookies publicitaires. Si nous ajoutons un jour des outils de mesure d'audience, nous demanderons votre accord quand la loi l'exige.",
          ],
        },
        {
          id: "security",
          title: "11. Sécurité",
          paragraphs: [
            "Nous protégeons vos données par des connexions chiffrées (HTTPS), des contrôles d'accès, la séparation des rôles et la surveillance des accès. Aucun système n'est infaillible : en cas de incident touchant vos données, nous vous informerons ainsi que les autorités compétentes, conformément à la loi.",
          ],
        },
        {
          id: "minors",
          title: "12. Mineurs",
          paragraphs: [
            "Planoka est réservée aux personnes d'au moins 15 ans. Entre 15 et 18 ans, l'accord d'un parent ou tuteur légal est requis. Si nous apprenons qu'un compte a été créé en dessous de cet âge, nous le supprimons.",
          ],
        },
        {
          id: "changes",
          title: "13. Modifications de cette politique",
          paragraphs: [
            "Nous pouvons mettre cette politique à jour. En cas de changement important, nous vous en informerons dans l'application et, si nécessaire, nous vous demanderons de la valider de nouveau. La version et la date en haut de page indiquent la dernière mise à jour.",
          ],
        },
        {
          id: "contact",
          title: "14. Nous contacter",
          paragraphs: [`${p.brandName}, ${p.city}, ${p.country} — ${p.supportEmail}`],
        },
      ],
    };
  }

  if (id === "terms") {
    if (isEn) {
      return {
        id: "terms",
        version: LEGAL_VERSIONS.terms,
        title: "Terms of Use",
        updatedLabel: "Last updated: December 20, 2026 · Version 1.0",
        intro:
          "Welcome to Planoka. By creating an account or using the app, you agree to these Terms, our Privacy Policy, and our Community Rules. If you do not agree, do not use Planoka.",
        sections: [
          {
            id: "service",
            title: "1. The Service",
            paragraphs: [
              "Planoka is a community platform for discovering and sharing local deals: restaurants, outings, leisure, shopping, services, sports, and more. Planoka connects users but is not a party to purchases, bookings, meetings, or agreements made between users or with merchants.",
            ],
          },
          {
            id: "account",
            title: "2. Your Account",
            paragraphs: [],
            bullets: [
              "You must be at least 15 years old. Between 15 and 18, the consent of a parent or legal guardian is required.",
              "Your account information must be accurate and up to date. One account belongs to one person.",
              "You are responsible for the security of your access. Notify us promptly of any unauthorized use.",
              "You may not impersonate another person or business.",
            ],
          },
          {
            id: "content",
            title: "3. Content You Publish",
            paragraphs: [],
            bullets: [
              "You retain ownership of your content (text, photos, videos, comments).",
              "You grant Planoka a non-exclusive, royalty-free, worldwide license to host, display, technically adapt (resize, compress), and present such content within the app and its promotional materials while published. This license ends when you delete the content, except for technical backup copies and content already shared by others.",
              "You warrant that you have the right to publish what you post, that the information is accurate (location, price, hours, terms), and that identifiable people have given consent.",
              "A deal may contain a single video or one or more photos, not both.",
            ],
          },
          {
            id: "moderation",
            title: "4. Moderation",
            paragraphs: [
              "Deals may be subject to review before becoming visible. Planoka may reject, hide, or remove any content that violates these Terms or the Community Rules, or that is reported as illegal or dangerous. We strive to explain our decisions whenever possible.",
            ],
          },
          {
            id: "sanctions",
            title: "5. Sanctions and Appeals",
            paragraphs: [
              `In case of violation, Planoka may: remove content, issue a warning, limit certain features, suspend, or delete the account. Sanctions are proportionate to severity and repetition, and immediate in cases of danger or clear illegality. You may appeal a decision by writing to ${p.privacyEmail} with your username and the relevant details.`,
            ],
          },
          {
            id: "commercial",
            title: "6. Commercial Deals and Promotions",
            paragraphs: [
              "Merchants and organizers are solely responsible for their offers, prices, availability, and service quality. Any promotion must be real and verifiable. Sponsored or partnership content must be clearly labeled as such. Planoka guarantees neither the accuracy of user-published information nor the quality of offers.",
            ],
          },
          {
            id: "caution",
            title: "7. Caution",
            paragraphs: [
              "Before traveling or paying, verify information (call, ask for proof). Avoid paying strangers in advance, prefer public places for meetups, and report any suspicious behavior.",
            ],
          },
          {
            id: "ip",
            title: "8. Planoka Ownership",
            paragraphs: [
              "The Planoka brand, logo, mascot, interface, and code are protected. You have a personal, limited, revocable right to use the app. Copying, mass scraping, diverting, disrupting the service, or bypassing its security measures is prohibited.",
            ],
          },
          {
            id: "notifications",
            title: "9. Notifications and Communications",
            paragraphs: [
              "We may send you notifications and emails related to your account and activity. You manage your preferences in settings.",
            ],
          },
          {
            id: "availability",
            title: "10. Service Availability",
            paragraphs: [
              "We do our best to keep Planoka available, but the service may be interrupted (maintenance, incident, force majeure) and evolve. We do not guarantee error-free operation.",
            ],
          },
          {
            id: "liability",
            title: "11. Liability",
            paragraphs: [
              "To the extent permitted by law, Planoka is not liable for: content published by users, transactions or meetings between users, or indirect damages related to using the service. Planoka acts promptly to remove clearly illegal content once reported. Nothing in these terms limits liability that cannot be limited by law.",
            ],
          },
          {
            id: "termination",
            title: "12. Termination",
            paragraphs: [
              "You can delete your account at any time in settings. Planoka may suspend or close an account for serious or repeated violations. Clauses that must survive termination (ownership, liability, disputes) continue to apply.",
            ],
          },
          {
            id: "law",
            title: "13. Governing Law and Disputes",
            paragraphs: [
              `These Terms are governed by Cameroonian law. In the event of a dispute, we first seek an amicable solution. Failing that, the competent courts of ${p.jurisdictionCity} shall have jurisdiction.`,
            ],
          },
          {
            id: "changes",
            title: "14. Changes",
            paragraphs: [
              "We may modify these Terms. For material changes, we will notify you in the app and may ask you to accept them again to continue using Planoka. The version and date at the top indicate the latest update.",
            ],
          },
          {
            id: "contact",
            title: "15. Contact",
            paragraphs: [`${p.brandName} ${p.city}, ${p.countryEn} — ${p.supportEmail}`],
          },
        ],
      };
    }

    return {
      id: "terms",
      version: LEGAL_VERSIONS.terms,
      title: "Conditions d'utilisation",
      updatedLabel: "Dernière mise à jour : 20 décembre 2026 · Version 1.0",
      intro:
        "Bienvenue sur Planoka. En créant un compte ou en utilisant l'application, vous acceptez les présentes conditions, la Politique de confidentialité et les Règles de la communauté. Si vous n'êtes pas d'accord, n'utilisez pas Planoka.",
      sections: [
        {
          id: "service",
          title: "1. Le service",
          paragraphs: [
            "Planoka est une plateforme communautaire qui permet de découvrir et de partager des « bons plans » locaux : restaurants, sorties, loisirs, shopping, services, sport et plus. Planoka met en relation des utilisateurs mais n'est pas partie aux achats, réservations, rendez-vous ou accords conclus entre eux ou avec des commerçants.",
          ],
        },
        {
          id: "account",
          title: "2. Votre compte",
          paragraphs: [],
          bullets: [
            "Vous devez avoir au moins 15 ans. Entre 15 et 18 ans, l'accord d'un parent ou tuteur légal est nécessaire.",
            "Les informations de votre compte doivent être exactes et à jour. Un compte appartient à une seule personne.",
            "Vous êtes responsable de la sécurité de votre accès. Prévenez-nous rapidement en cas d'usage non autorisé.",
            "Vous ne pouvez pas usurper l'identité d'une autre personne ou d'une entreprise.",
          ],
        },
        {
          id: "content",
          title: "3. Les contenus que vous publiez",
          paragraphs: [],
          bullets: [
            "Vous restez propriétaire de vos contenus (textes, photos, vidéos, commentaires).",
            "Vous accordez à Planoka une licence non exclusive, gratuite et mondiale pour héberger, afficher, adapter techniquement (redimensionner, compresser) et présenter ces contenus dans l'application et ses supports de promotion, pendant la durée où ils sont publiés. Cette licence prend fin quand vous supprimez le contenu, sauf pour les copies techniques de sauvegarde et les contenus déjà partagés par d'autres.",
            "Vous garantissez avoir le droit de publier ce que vous publiez, que les informations sont exactes (lieu, prix, horaires, conditions) et que les personnes reconnaissables ont donné leur accord.",
            "Un plan peut contenir une seule vidéo ou une ou plusieurs photos, pas les deux.",
          ],
        },
        {
          id: "moderation",
          title: "4. Modération",
          paragraphs: [
            "Les plans peuvent être soumis à une validation avant d'être visibles. Planoka peut refuser, masquer ou supprimer tout contenu qui ne respecte pas les présentes conditions ou les Règles de la communauté, ou qui est signalé comme illégal ou dangereux. Nous nous efforçons d'expliquer nos décisions quand c'est possible.",
          ],
        },
        {
          id: "sanctions",
          title: "5. Sanctions et contestation",
          paragraphs: [
            `En cas de manquement, Planoka peut : retirer un contenu, avertir, limiter certaines fonctions, suspendre ou supprimer le compte. La sanction est proportionnée à la gravité et à la répétition des faits, et immédiate en cas de danger ou d'illégalité manifeste. Vous pouvez contester une décision en écrivant à ${p.privacyEmail} en indiquant votre nom d'utilisateur et les faits concernés.`,
          ],
        },
        {
          id: "commercial",
          title: "6. Plans commerciaux et promotions",
          paragraphs: [
            "Les commerçants et organisateurs sont seuls responsables de leurs offres, prix, disponibilités et de la qualité de leurs services. Toute promotion doit être réelle et vérifiable. Les contenus sponsorisés ou issus d'un partenariat doivent être clairement indiqués comme tels. Planoka ne garantit ni l'exactitude des informations publiées par les utilisateurs ni la qualité des offres.",
          ],
        },
        {
          id: "caution",
          title: "7. Prudence",
          paragraphs: [
            "Avant un déplacement ou un paiement, vérifiez les informations (appelez, demandez des preuves). Évitez de payer à l'avance à un inconnu, privilégiez des lieux publics pour les rencontres et signalez tout comportement suspect.",
          ],
        },
        {
          id: "ip",
          title: "8. Propriété de Planoka",
          paragraphs: [
            "La marque Planoka, son logo, sa mascotte, son interface et son code sont protégés. Vous disposez d'un droit personnel, limité et révocable d'utiliser l'application. Il est interdit de copier, extraire en masse (scraping), détourner ou perturber le service, ou de contourner ses mesures de sécurité.",
          ],
        },
        {
          id: "notifications",
          title: "9. Notifications et communications",
          paragraphs: [
            "Nous pouvons vous envoyer des notifications et des e-mails liés à votre compte et à votre activité. Vous gérez vos préférences dans les paramètres.",
          ],
        },
        {
          id: "availability",
          title: "10. Disponibilité du service",
          paragraphs: [
            "Nous faisons de notre mieux pour que Planoka soit disponible, mais le service peut être interrompu (maintenance, incident, force majeure) et évoluer. Nous ne garantissons pas l'absence d'erreurs.",
          ],
        },
        {
          id: "liability",
          title: "11. Responsabilité",
          paragraphs: [
            "Dans la mesure permise par la loi, Planoka n'est pas responsable : des contenus publiés par les utilisateurs, des transactions ou rencontres entre utilisateurs, ni des dommages indirects liés à l'usage du service. Planoka agit rapidement pour retirer un contenu manifestement illégal dès qu'il lui est signalé. Rien dans ces conditions ne limite une responsabilité que la loi ne permet pas de limiter.",
          ],
        },
        {
          id: "termination",
          title: "12. Fin de l'utilisation",
          paragraphs: [
            "Vous pouvez supprimer votre compte à tout moment depuis les paramètres. Planoka peut suspendre ou fermer un compte en cas de manquement grave ou répété. Les articles qui doivent rester en vigueur après la fin du compte (propriété, responsabilité, litiges) continuent de s'appliquer.",
          ],
        },
        {
          id: "law",
          title: "13. Droit applicable et litiges",
          paragraphs: [
            `Les présentes conditions sont régies par le droit camerounais. En cas de litige, nous cherchons d'abord une solution à l'amiable. À défaut, les tribunaux compétents de ${p.jurisdictionCity} seront saisis.`,
          ],
        },
        {
          id: "changes",
          title: "14. Modifications",
          paragraphs: [
            "Nous pouvons modifier ces conditions. En cas de changement important, nous vous préviendrons dans l'application et pourrons vous demander de les accepter de nouveau pour continuer à utiliser Planoka. La version et la date en haut de page indiquent la dernière mise à jour.",
          ],
        },
        {
          id: "contact",
          title: "15. Contact",
          paragraphs: [`${p.brandName} ${p.city}, ${p.country} — ${p.supportEmail}`],
        },
      ],
    };
  }

  // community-rules
  if (isEn) {
    return {
      id: "community-rules",
      version: LEGAL_VERSIONS.rules,
      title: "Community Rules",
      updatedLabel: "Last updated: December 20, 2026 · Version 1.0",
      intro:
        "Planoka is a community sharing real local deals to experience your city differently. For it to work, trust is essential. Here are the essentials: real places, real info, respect.",
      sections: [
        {
          id: "expected",
          title: "What we expect from you",
          paragraphs: [],
          bullets: [
            "Real, verifiable deals: you visited the place, you know the business or event, or the info comes from the organizer.",
            "Accurate info: place, city, price, hours, offer conditions, category.",
            "Your own media or media you have the right to use. A single video OR one or more photos per deal.",
            "Respect in comments, even when you disagree.",
            "Honest reviews: boost a deal because you like it, not because someone asked in exchange for something.",
            "Transparency: if it is an ad or partnership, say so.",
          ],
        },
        {
          id: "prohibited",
          title: "What is not allowed",
          paragraphs: [
            "Scams and deception: fake promotions, fake prices, non-existent offers, suspicious advance payment requests, fake accounts, fake reviews, bought or traded boosts, bots.",
            "Violence, hate, and harassment: threats, insults, harassment, incitement to violence, discriminatory or hateful speech (origin, ethnicity, tribe, nationality, religion, gender, orientation, disability, etc.).",
            "Sensitive content: nudity, explicit sexual content, or sexualization of anyone. Minors: zero tolerance for any content endangering or sexualizing minors — such content is removed and may be reported to authorities. Weapons, drugs, dangerous or counterfeit products, or unauthorized medicines. Any content illegal under Cameroonian law.",
            "Privacy: do not publish others' personal information (phone number, private address, ID documents) or recognizable photos without consent. Do not impersonate anyone.",
            "Spam and platform abuse: repetitive ads, duplicate deals, malicious links, deals unrelated to the selected category, automated data scraping, or service disruption.",
            "Copyright: do not publish content you do not have the right to use (photos, videos, music).",
          ],
        },
        {
          id: "merchants",
          title: "For merchants and organizers",
          paragraphs: [],
          bullets: [
            "Your prices, hours, and conditions must be clear and up to date.",
            "Your promotions must be real. If an offer ends, remove or update the deal.",
            "You are responsible for your offers and service.",
          ],
        },
        {
          id: "safety",
          title: "Safety: smart habits before going out",
          paragraphs: [
            "Verify the address, call if possible, avoid paying someone you don't know in advance, prefer public places. If something seems suspicious, report it.",
          ],
        },
        {
          id: "enforcement",
          title: "What happens when a rule is broken",
          paragraphs: [],
          bullets: [
            "Deals may be reviewed before publication. A rejected deal is notified to you.",
            "Anyone can report a deal, comment, or account via the “...” menu. Reports are reviewed by our team.",
            "Depending on severity: content removal, warning, feature restrictions, account suspension, or deletion. In cases of danger or clear illegality, action is immediate.",
            `Think we made a mistake? Write to us at ${p.privacyEmail} with your username and the relevant content. We will re-examine.`,
            "In an emergency (threat, danger to a person), contact local authorities first.",
          ],
        },
        {
          id: "updates",
          title: "Updates",
          paragraphs: [
            "These rules may evolve with the community. For material changes, you will be notified in the app.",
          ],
        },
      ],
    };
  }

  return {
    id: "community-rules",
    version: LEGAL_VERSIONS.rules,
    title: "Règles de la communauté",
    updatedLabel: "Dernière mise à jour : 20 décembre 2026 · Version 1.0",
    intro:
      "Planoka, c'est une communauté qui partage de vrais bons plans pour vivre sa ville autrement. Pour que ça marche, il faut de la confiance. Voici l'essentiel : de vraies adresses, de vraies infos, du respect.",
    sections: [
      {
        id: "expected",
        title: "Ce qu'on attend de toi",
        paragraphs: [],
        bullets: [
          "Des plans réels et vérifiables : tu es allé sur place, tu connais le commerce ou l'événement, ou l'information vient de l'organisateur.",
          "Des infos exactes : lieu, ville, prix, horaires, conditions de l'offre, catégorie.",
          "Des médias à toi ou que tu as le droit d'utiliser. Une seule vidéo ou une ou plusieurs photos par plan.",
          "Du respect dans les commentaires, même quand tu n'es pas d'accord.",
          "Des avis honnêtes : boost un plan parce qu'il te plaît, pas parce qu'on te l'a demandé en échange de quelque chose.",
          "De la transparence : si c'est une publicité ou un partenariat, dis-le.",
        ],
      },
      {
        id: "prohibited",
        title: "Ce qui n'est pas autorisé",
        paragraphs: [
          "Arnaques et tromperie : fausses promotions, faux prix, offres qui n'existent pas, demandes de paiement à l'avance suspectes. Faux comptes, faux avis, boosts achetés ou échangés, bots.",
          "Violence, haine et harcèlement : menaces, insultes, harcèlement, incitation à la violence. Propos discriminatoires ou haineux (origine, ethnie, tribu, nationalité, religion, genre, orientation, handicap, etc.).",
          "Contenus sensibles : nudité, contenus sexuels explicites ou sexualisation de quiconque. Mineurs : tolérance zéro pour tout contenu les mettant en danger ou les sexualisant (supprimés et pouvant être signalés aux autorités). Armes, drogues, produits dangereux, contrefaits ou médicaments vendus sans autorisation. Tout contenu illégal selon la loi camerounaise.",
          "Vie privée : ne publie pas les informations personnelles d'autrui (numéro, adresse privée, pièces d'identité) ni de photos reconnaissables de personnes sans leur accord. Ne fais pas passer quelqu'un pour une autre personne.",
          "Spam et abus de la plateforme : publicités répétitives, plans en doublon, liens malveillants, plans sans rapport avec la catégorie choisie. Collecte automatique des données, détournement ou perturbation du service.",
          "Droits d'auteur : ne publie pas de contenus que tu n'as pas le droit d'utiliser (photos, vidéos, musiques).",
        ],
      },
      {
        id: "merchants",
        title: "Pour les commerçants et organisateurs",
        paragraphs: [],
        bullets: [
          "Tes prix, horaires et conditions doivent être clairs et à jour.",
          "Tes promotions doivent être réelles. Si une offre se termine, retire ou modifie le plan.",
          "Tu es responsable de tes offres et de ton service.",
        ],
      },
      {
        id: "safety",
        title: "Sécurité : bon réflexe avant de sortir",
        paragraphs: [
          "Vérifie l'adresse, appelle si possible, évite de payer à l'avance à quelqu'un que tu ne connais pas, privilégie les lieux publics. Si quelque chose te semble suspect, signale-le.",
        ],
      },
      {
        id: "enforcement",
        title: "Comment ça se passe quand une règle n'est pas respectée",
        paragraphs: [],
        bullets: [
          "Les plans peuvent être validés avant publication. Un plan refusé t'est signalé.",
          "Tout le monde peut signaler un plan, un commentaire ou un compte via le menu « ... ». Les signalements sont examinés par l'équipe.",
          "Selon la gravité : contenu retiré, avertissement, limitation de certaines fonctions, suspension ou suppression du compte. En cas de danger ou d'illégalité manifeste, la réaction est immédiate.",
          `Tu penses qu'on s'est trompé ? Écris-nous à ${p.privacyEmail} avec ton nom d'utilisateur et le contenu concerné. Nous réexaminons.`,
          "En cas d'urgence (menace, danger pour une personne), contacte d'abord les autorités locales.",
        ],
      },
      {
        id: "updates",
        title: "Mises à jour",
        paragraphs: [
          "Ces règles peuvent évoluer avec la communauté. En cas de changement important, tu seras prévenu dans l'application.",
        ],
      },
    ],
  };
}
