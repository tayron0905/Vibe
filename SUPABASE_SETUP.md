# Supabase – Startkonfiguration für Vibe

Diese Datei ist ein Datenmodell-Startpunkt. Die Website läuft zunächst mit Demo-Clips und lokalen UI-Aktionen. Für echte Accounts, dauerhafte Uploads, Likes, Kommentare, Follow-Beziehungen, Nachrichten und Benachrichtigungen müssen Auth, Tabellen, Storage und Policies eingerichtet und anschließend in der App verdrahtet werden.

## 1. Projekt verbinden
Lege in GitHub/Vercel folgende Umgebungsvariablen an (niemals den Service-Role-Key im Browser verwenden):
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY` (oder Publishable Key)

Kopiere `.env.example` lokal nach `.env.local`.

## 2. Empfohlenes Datenmodell
- `profiles`: öffentliche Profilinformationen, Username, Avatar, Bio
- `videos`: Video-Metadaten, Storage-Pfad, Caption, Sichtbarkeit
- `follows`: Follower-/Following-Beziehungen
- `video_likes`, `video_comments`, `video_bookmarks`
- `notifications`: Follow-, Like- und Kommentar-Benachrichtigungen
- `conversations`, `conversation_members`, `messages`
- `hashtags`, `video_hashtags`
- `sounds`: Sound-Metadaten und Lizenzinformationen
- `reports`, `blocks`: Moderation und Sicherheit

## 3. Storage
Erstelle einen privaten Bucket `videos`. Für öffentliche Videoauslieferung kann später ein CDN oder ein gezielt öffentlicher Bucket mit passenden Policies eingesetzt werden. Erstelle zusätzlich einen Bucket `avatars`. Begrenze Dateigrößen und MIME-Typen und prüfe Uploads serverseitig.

## 4. Wichtige Hinweise
- RLS für jede Tabelle aktivieren und Policies pro Aktion testen.
- Nutzer dürfen Profile nur im erlaubten Umfang ändern.
- Likes, Kommentare, Follow-Beziehungen und Nachrichten müssen an `auth.uid()` gebunden sein.
- Nachrichten nur für Mitglieder der jeweiligen Unterhaltung lesbar machen.
- Video-Upload und Moderation serverseitig validieren.
- Live-Streaming benötigt zusätzlich einen Streaming-Anbieter bzw. eigene Medien-Infrastruktur; eine Supabase-Tabelle allein reicht nicht.
- Musik/Sounds nur mit passenden Nutzungsrechten anbieten.
- Für echte TikTok-ähnliche Empfehlungen braucht es später Event-Tracking und einen Empfehlungsdienst.

## 5. Nächste Implementierungsschritte
1. Authentifizierung (Registrierung, Login, Passwort-Reset).
2. Profil lesen/ändern.
3. Video Storage Upload + Eintrag in `videos`.
4. Feed aus veröffentlichten Videos laden und paginieren.
5. Likes, Kommentare, Favoriten und Follow-Beziehungen persistent machen.
6. Realtime-Nachrichten und Benachrichtigungen.
7. Moderation, Melden/Blockieren und Datenschutzfunktionen.

Die aktuelle Oberfläche enthält bewusst keine geheimen Schlüssel und erstellt keine Supabase-Tabellen automatisch.

## 6. Privatsphäre und echte Video-Uploads

Die Migration `supabase/migrations/20261210_vibe_privacy.sql` richtet Profile, private Konten, Follow-Anfragen, Videos, den privaten Storage-Bucket und Row-Level-Security ein.

**Einmal ausführen:** Supabase Dashboard → SQL Editor → New query. Den vollständigen Inhalt der Migrationsdatei aus GitHub einfügen und auf Run klicken.

- Konten sind standardmäßig öffentlich. Im Profil kann auf „Privat“ umgestellt werden.
- Videos können beim Upload als „Öffentlich“ oder „Privat – nur ich“ markiert werden.
- Videos liegen in einem privaten Storage-Bucket und werden nur nach erfolgreicher Datenbank-Berechtigungsprüfung über zeitlich begrenzte Links abgespielt.
- Öffentliche Videos eines privaten Kontos sind nur für bestätigte Follower sichtbar.
- Follow-Anfragen werden in `follows` gespeichert; die Oberfläche zum Annehmen/Ablehnen von Anfragen wird separat ergänzt.

Die SQL-Migration muss vor dem ersten Upload ausgeführt werden. Der Browser verwendet weiterhin ausschließlich den Publishable/Anon-Key, niemals den Service-Role-Key.
