
'use client';

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Mail, Phone, Clock } from "lucide-react";

export default function ContactPage() {

    const WHATSAPP_NUMBER = "221784513633";
    const WHATSAPP_MESSAGE = "Bonjour Sonko Shop, j'ai une question concernant...";
    const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(WHATSAPP_MESSAGE)}`;

    return (
        <div className="page-immersive container mx-auto px-4 py-8 sm:py-12">
            <div className="mx-auto max-w-5xl space-y-6">
                <div className="immersive-hero-band px-5 py-8 sm:px-6 sm:py-10 sm:px-10 sm:py-12">
                    <p aria-hidden className="text-outline pointer-events-none absolute -right-2 top-2 select-none text-7xl font-black leading-none tracking-tighter sm:text-8xl">
                        CONTACT
                    </p>
                    <div className="relative">
                        <p className="band-kicker">On te répond vite</p>
                        <h1 className="mt-3 text-4xl font-black tracking-tight sm:text-5xl">Contactez-nous</h1>
                        <p className="mt-3 max-w-xl text-base text-white/70 sm:text-lg">
                            Une question ? Une suggestion ? Nous sommes à votre écoute.
                        </p>
                    </div>
                </div>

                <div className="grid gap-6 md:grid-cols-2">
                    {/* Contact Form */}
                    <div className="glass-card stagger-item p-6 sm:p-8">
                        <h2 className="text-2xl font-black tracking-tight">Envoyez-nous un message</h2>
                        <form action={whatsappUrl} target="_blank" className="mt-6 space-y-4">
                            <div className="space-y-2">
                                <Label htmlFor="name">Nom complet</Label>
                                <Input id="name" placeholder="Votre nom complet" name="name" className="h-11 rounded-xl" />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="phone">Téléphone</Label>
                                <Input id="phone" type="tel" placeholder="Votre numéro de téléphone" name="phone" className="h-11 rounded-xl" />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="message">Message</Label>
                                <Textarea id="message" placeholder="Écrivez votre message ici..." rows={5} name="message" className="rounded-xl" />
                            </div>
                            <Button type="submit" className="h-12 w-full rounded-full bg-brand-blue-600 text-base font-bold text-white hover:bg-brand-blue-500">Envoyer via WhatsApp</Button>
                        </form>
                    </div>

                    {/* Contact Info */}
                    <div className="space-y-4">
                        <h2 className="px-1 text-2xl font-black tracking-tight">Nos Coordonnées</h2>
                        <a
                            href={whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="glass-card stagger-item flex items-center gap-4 p-5"
                            style={{ animationDelay: '60ms' }}
                        >
                            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-green-600/10 text-brand-green-600 ring-4 ring-brand-green-500/10">
                                <Phone className="h-6 w-6" />
                            </span>
                            <span>
                                <span className="block font-bold">WhatsApp &amp; Téléphone</span>
                                <span className="block text-sm text-muted-foreground">78 451 36 33 / 78 139 58 93</span>
                            </span>
                        </a>
                        <a
                            href="mailto:sonkoshop1@gmail.com"
                            className="glass-card stagger-item flex items-center gap-4 p-5"
                            style={{ animationDelay: '120ms' }}
                        >
                            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-blue-600/10 text-brand-blue-600 ring-4 ring-brand-blue-500/10">
                                <Mail className="h-6 w-6" />
                            </span>
                            <span>
                                <span className="block font-bold">Email</span>
                                <span className="block break-all text-sm text-muted-foreground">sonkoshop1@gmail.com</span>
                            </span>
                        </a>
                        <div className="glass-card stagger-item flex items-center gap-4 p-5" style={{ animationDelay: '180ms' }}>
                            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-neutral-950 text-white ring-4 ring-neutral-950/10">
                                <Clock className="h-6 w-6" />
                            </span>
                            <span>
                                <span className="block font-bold">Horaires de service</span>
                                <span className="block text-sm text-muted-foreground">Lundi - Samedi : 09h00 - 20h00</span>
                            </span>
                        </div>
                    </div>
                </div>

                {/* Google Maps Embed */}
                <div className="glass-card stagger-item p-4 sm:p-6" style={{ animationDelay: '240ms' }}>
                    <h2 className="mb-4 px-2 text-center text-2xl font-black tracking-tight">Notre Boutique</h2>
                    <div className="w-full overflow-hidden rounded-2xl">
                        <iframe
                            src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d30858.68110870231!2d-17.318556789160123!3d14.806437199999998!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0xec1a1d8282d2fa7%3A0x2b3c5eb9f8c3e3d2!2sSonko%20Shop!5e0!3m2!1sfr!2ssn!4v1763213371519!5m2!1sfr!2ssn"
                            width="100%"
                            height="350"
                            className="border-0"
                            allowFullScreen={true}
                            loading="lazy"
                            referrerPolicy="no-referrer-when-downgrade">
                        </iframe>
                    </div>
                </div>
            </div>
        </div>
    );
}
