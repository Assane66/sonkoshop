'use client';

import { Rocket, ShoppingBag, Goal, MapPin, Heart, Phone, Mail } from "lucide-react";

const categories = [
  "Vêtements tendance",
  "Maillots de clubs",
  "Pantalons de sport",
  "Chaussures",
  "Accessoires de mode",
  "Équipements sportifs",
];

export default function AboutPage() {
  return (
    <div className="page-immersive container mx-auto px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="immersive-hero-band px-6 py-10 sm:px-10 sm:py-12">
          <p aria-hidden className="text-outline pointer-events-none absolute -right-2 top-2 select-none text-7xl font-black leading-none tracking-tighter sm:text-8xl">
            SONKO
          </p>
          <div className="relative">
            <p className="band-kicker">Notre histoire</p>
            <h1 className="mt-3 max-w-2xl text-4xl font-black tracking-tight sm:text-5xl">À propos de Sonko Shop</h1>
            <p className="mt-3 max-w-2xl text-base text-white/70 sm:text-lg">
              Bien plus qu’une simple boutique : c’est une aventure humaine, née de la passion, de l’amitié et d’une vision commune.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <span className="rounded-2xl bg-white/10 px-4 py-3 backdrop-blur">
                <span className="block text-2xl font-black leading-none">2023</span>
                <span className="mt-1 block text-xs font-semibold uppercase tracking-widest text-white/60">Année de création</span>
              </span>
              <span className="rounded-2xl bg-white/10 px-4 py-3 backdrop-blur">
                <span className="block text-2xl font-black leading-none">Tivaouane Peulh</span>
                <span className="mt-1 block text-xs font-semibold uppercase tracking-widest text-white/60">Notre boutique</span>
              </span>
              <span className="rounded-2xl bg-white/10 px-4 py-3 backdrop-blur">
                <span className="block text-2xl font-black leading-none text-brand-green-400">Partout</span>
                <span className="mt-1 block text-xs font-semibold uppercase tracking-widest text-white/60">Livraison au Sénégal</span>
              </span>
            </div>
          </div>
        </div>

        <section className="glass-card stagger-item flex flex-col items-start gap-6 p-6 sm:p-8 md:flex-row md:items-center md:gap-8">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-3xl bg-brand-blue-600/10 text-brand-blue-600 ring-8 ring-brand-blue-500/10">
            <Rocket className="h-8 w-8" />
          </span>
          <div>
            <h2 className="mb-2 text-2xl font-black tracking-tight">Une idée née avec peu, mais portée par la volonté</h2>
            <p className="text-foreground/80">
              Créée le 28 août 2023, Sonko Shop est le fruit de la collaboration entre <strong>Mohamed Saho</strong>, l’initiateur de l’idée, et <strong>Alhassane Ba</strong>, tous deux animés par le rêve de proposer des produits de qualité accessibles à tous. À l’origine, l’équipe comptait également Abdoulaye Sow, qui a contribué au lancement avant de se retirer. Aujourd’hui, Mohamed et Alhassane assurent ensemble la gestion et le développement de la boutique.
            </p>
            <p className="mt-2 text-foreground/80">
              Nous avons démarré avec des moyens très limités, en investissant chacun une petite part. Pas de grands fonds, pas de vitrines luxueuses. Seulement la foi en notre projet, la confiance entre nous et une détermination à toute épreuve. Petit à petit, Alhamdoulilah, nous avons grandi, élargi notre gamme et fidélisé nos premiers clients.
            </p>
          </div>
        </section>

        <section className="glass-card stagger-item p-6 sm:p-8" style={{ animationDelay: '60ms' }}>
          <div className="text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-3xl bg-brand-green-600/10 text-brand-green-600 ring-8 ring-brand-green-500/10">
              <ShoppingBag className="h-7 w-7" />
            </span>
            <h2 className="mb-2 mt-5 text-2xl font-black tracking-tight">Ce que nous proposons</h2>
            <p className="mx-auto max-w-2xl text-muted-foreground">
              Au début, Sonko Shop ne proposait que des maillots. Aujourd’hui, notre offre s’est élargie pour inclure une vaste gamme de produits.
            </p>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3 text-center sm:grid-cols-3 sm:gap-4">
            {categories.map((category, index) => (
              <div
                key={category}
                className="stagger-item rounded-2xl border border-border bg-background px-4 py-5 font-bold shadow-sm transition-transform duration-300 hover:-translate-y-1"
                style={{ animationDelay: `${index * 50}ms` }}
              >
                {category}
              </div>
            ))}
          </div>
          <p className="mt-5 text-center text-muted-foreground">
            Notre objectif est de répondre aux besoins de tous, des passionnés de sport aux amoureux de la mode.
          </p>
        </section>

        <section className="glass-card stagger-item flex flex-col items-start gap-6 p-6 sm:p-8 md:flex-row md:items-center md:gap-8" style={{ animationDelay: '120ms' }}>
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-3xl bg-neutral-950 text-white ring-8 ring-neutral-950/10">
            <Goal className="h-8 w-8" />
          </span>
          <div>
            <h2 className="mb-2 text-2xl font-black tracking-tight">Notre mission</h2>
            <p className="mb-3 text-foreground/80">
              Nous croyons que chaque personne au Sénégal, peu importe sa ville ou son quartier, doit pouvoir acheter facilement ce dont elle a besoin — sans se ruiner, sans se déplacer loin, sans complications.
            </p>
            <ul className="list-disc space-y-2 pl-5 text-foreground/80 marker:text-brand-blue-600">
              <li>Rendre les vêtements et équipements de qualité <strong>accessibles à tous</strong>.</li>
              <li>Offrir un service <strong>proche, humain et professionnel</strong>.</li>
              <li>Créer une marque <strong>respectée, inspirante et durable</strong>.</li>
            </ul>
          </div>
        </section>

        <section className="immersive-hero-band stagger-item px-6 py-10 text-center sm:px-10" style={{ animationDelay: '180ms' }}>
          <div className="relative">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-3xl bg-white/10 text-brand-blue-400 ring-8 ring-white/5">
              <MapPin className="h-7 w-7" />
            </span>
            <h2 className="mb-3 mt-5 text-2xl font-black tracking-tight">Où nous trouver</h2>
            <div className="space-y-2 text-white/70">
              <p><strong className="text-white">Adresse :</strong> Tivaouane Peulh, Sénégal</p>
              <p className="flex flex-wrap items-center justify-center gap-2">
                <Phone className="h-4 w-4" />
                <a href="tel:784513633" className="font-semibold text-white hover:text-brand-blue-400">78 451 36 33</a>
                <span aria-hidden>/</span>
                <a href="tel:781395893" className="font-semibold text-white hover:text-brand-blue-400">78 139 58 93</a>
              </p>
              <p className="flex flex-wrap items-center justify-center gap-2">
                <Mail className="h-4 w-4" />
                <a href="mailto:sonkoshop1@gmail.com" className="break-all font-semibold text-white hover:text-brand-blue-400">sonkoshop1@gmail.com</a>
              </p>
              <p>🌐 Livraison possible partout au Sénégal</p>
            </div>
          </div>
        </section>

        <div className="glass-card stagger-item p-6 text-center sm:p-8" style={{ animationDelay: '240ms' }}>
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-3xl bg-brand-blue-600/10 ring-8 ring-brand-blue-500/10">
            <Heart className="h-7 w-7 fill-brand-blue-600 text-brand-blue-600" />
          </span>
          <h2 className="mb-2 mt-5 text-2xl font-black tracking-tight">Merci à vous</h2>
          <p className="mx-auto max-w-2xl text-muted-foreground">
            Chaque client, chaque commande, chaque mot d’encouragement nous pousse à continuer. Sonko Shop, c’est vous. Merci de faire partie de cette aventure.
          </p>
        </div>
      </div>
    </div>
  );
}
