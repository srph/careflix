<?php

namespace Tests\Feature;

use App\Show;
use App\ShowGroup;
use App\ShowVideo;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class FreeShowSeederTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        // These tests never use or reset the developer's MySQL database.
        config([
            'database.default' => 'sqlite',
            'database.connections.sqlite.database' => ':memory:',
        ]);
        DB::purge('sqlite');
        $this->assertSame(':memory:', DB::connection()->getDatabaseName());
        $this->artisan('migrate', ['--force' => true]);
    }

    public function test_it_seeds_movies_and_series_once()
    {
        $this->seed(\FreeShowSeeder::class);

        $this->assertSame(17, Show::where('title_type', 'movie')->count());
        $this->assertSame(2, Show::where('title_type', 'series')->count());
        $this->assertSame(2, ShowGroup::count());
        $this->assertSame(28, ShowVideo::count());

        // A second run adds nothing.
        $this->seed(\FreeShowSeeder::class);
        $this->assertSame(19, Show::count());
        $this->assertSame(28, ShowVideo::count());
    }

    public function test_it_keeps_titles_that_were_already_there()
    {
        $mine = Show::forceCreate(['title' => 'Home video', 'title_type' => 'movie']);

        $this->seed(\FreeShowSeeder::class);

        $this->assertNotNull(Show::find($mine->id));
        $this->assertSame(20, Show::count());
    }

    public function test_every_title_is_playable_and_has_its_artwork()
    {
        $this->seed(\FreeShowSeeder::class);

        $movie = Show::where('title', 'Big Buck Bunny')->firstOrFail();
        $this->assertEquals(596, $movie->movie->duration);
        $this->assertStringStartsWith('https://archive.org/download/', $movie->movie->video_url);

        $series = Show::where('title', 'Caminandes')->firstOrFail();
        $this->assertNull($series->movie);
        $this->assertSame(['Llama Drama', 'Gran Dillama', 'Llamigos'], $series->groups()->firstOrFail()->videos()->orderBy('id')->pluck('title')->all());

        $previews = Show::pluck('preview_image')->merge(ShowVideo::whereNotNull('preview_image')->pluck('preview_image'));
        $this->assertCount(30, $previews);
        foreach ($previews as $preview) {
            $this->assertFileExists(public_path(ltrim(parse_url($preview, PHP_URL_PATH), '/')));
        }

        // Both columns are VARCHAR(255).
        foreach (ShowVideo::pluck('video_url') as $url) {
            $this->assertLessThanOrEqual(255, strlen($url));
        }
    }
}
