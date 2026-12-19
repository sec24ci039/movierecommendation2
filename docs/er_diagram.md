# ReelBay — Entity Relationship Diagram

```mermaid
erDiagram
    Role ||--o{ User : "has"
    User ||--o{ Session : "owns"
    User ||--o{ WatchHistory : "records"
    User ||--o{ WatchProgress : "tracks"
    User ||--o{ Watchlist : "saves"
    User ||--o{ Favourite : "likes"
    User ||--o{ SearchHistory : "searches"
    User ||--o{ Review : "writes"
    User ||--o{ Rating : "submits"
    User ||--o{ AnalyticsEvent : "triggers"
    User ||--o{ AdminLog : "audits"

    Language ||--o{ Movie : "primary_language"
    Language ||--o{ TVSeries : "primary_language"
    Country ||--o{ Movie : "origin_country"
    Country ||--o{ TVSeries : "origin_country"

    Movie ||--o{ MovieGenre : "categorized"
    Genre ||--o{ MovieGenre : "applies_to"
    TVSeries ||--o{ TVSeriesGenre : "categorized"
    Genre ||--o{ TVSeriesGenre : "applies_to"

    TVSeries ||--o{ Season : "contains"
    Season ||--o{ Episode : "contains"
    TVSeries ||--o{ Episode : "owns"

    StreamingProvider ||--o{ StreamingSource : "provides"
    Movie ||--o{ StreamingSource : "streams_via"
    Episode ||--o{ StreamingSource : "streams_via"

    Movie ||--o{ Subtitle : "has_subtitles"
    Episode ||--o{ Subtitle : "has_subtitles"
    StreamingSource ||--o{ Subtitle : "source_subtitles"

    Movie ||--o{ WatchProgress : "progress_for"
    TVSeries ||--o{ WatchProgress : "progress_for"
    Episode ||--o{ WatchProgress : "progress_for"

    Movie ||--o{ Watchlist : "listed_in"
    TVSeries ||--o{ Watchlist : "listed_in"
    Movie ||--o{ Favourite : "favourited_in"
    TVSeries ||--o{ Favourite : "favourited_in"
    Movie ||--o{ Review : "reviewed_on"
    TVSeries ||--o{ Review : "reviewed_on"
    Movie ||--o{ Rating : "rated_on"
    TVSeries ||--o{ Rating : "rated_on"
```
