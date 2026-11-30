<?php

use Carbon\Carbon;
use Illuminate\Database\Seeder;

/**
 * A library anyone may watch: Blender's open movies (Creative Commons Attribution) and films in the public
 * domain, streamed from the Internet Archive. Artwork is a frame of each film, in public/seed/previews
 * (see public/seed/CREDITS.md).
 *
 * Unlike ShowSeeder, this adds to the library instead of replacing it, and skips titles it already added.
 */
class FreeShowSeeder extends Seeder
{
    const ARCHIVE = 'https://archive.org/download/';

    /**
     * Run the database seeds.
     *
     * @return void
     */
    public function run()
    {
        foreach ($this->titles() as $title) {
            if (App\Show::where('title', $title['title'])->exists()) {
                $this->command->info("[FreeShowSeeder]: Skipped {$title['title']} (already in the library)");
                continue;
            }

            $isSeries = isset($title['episodes']);

            $show = new App\Show;
            $show->title = $title['title'];
            $show->title_type = $isSeries ? 'series' : 'movie';
            $show->synopsis = $title['synopsis'];
            $show->language = $title['language'] ?? 'English';
            $show->air_start = Carbon::create($title['year']);
            $show->air_end = isset($title['until']) ? Carbon::create($title['until']) : null;
            $show->age_rating = '';
            $show->preview_image = $this->preview($title['slug']);
            $show->save();

            if (!$isSeries) {
                $this->video($show, null, [
                    'video' => $title['video'],
                    'duration' => $title['duration'],
                    'synopsis' => $title['synopsis'],
                ]);
            } else {
                $season = new App\ShowGroup;
                $season->show_id = $show->id;
                $season->title = 'Season 1';
                $season->save();

                foreach ($title['episodes'] as $index => $episode) {
                    $this->video($show, $season, $episode + [
                        'preview' => $title['slug'] . '-' . ($index + 1),
                    ]);
                }
            }

            $this->command->info("[FreeShowSeeder]: Inserted {$show->title}");
        }
    }

    private function video($show, $season, $data)
    {
        $video = new App\ShowVideo;
        $video->show_id = $show->id;
        $video->show_group_id = $season ? $season->id : null;
        $video->title = $data['title'] ?? null;
        $video->video_url = self::ARCHIVE . $data['video'];
        $video->subtitle_url = '';
        $video->duration = $data['duration'];
        $video->synopsis = $data['synopsis'];
        $video->preview_image = isset($data['preview']) ? $this->preview($data['preview']) : null;
        $video->save();
    }

    /**
     * A still in public/seed/previews, served by this API (APP_URL).
     */
    private function preview($slug)
    {
        return url("seed/previews/{$slug}.jpg");
    }

    /**
     * `video` is the Internet Archive item and file; `duration` is in seconds.
     */
    private function titles()
    {
        return [
            // Blender's open movies. (c) Blender Foundation, Creative Commons Attribution.
            [
                'slug' => 'big-buck-bunny',
                'title' => 'Big Buck Bunny',
                'year' => 2008,
                'synopsis' => 'A gentle giant of a rabbit finally has enough of three bullying rodents, and plans a gloriously over-engineered revenge.',
                'video' => 'BigBuckBunny_124/Content/big_buck_bunny_720p_surround.mp4',
                'duration' => 596,
            ],
            [
                'slug' => 'sintel',
                'title' => 'Sintel',
                'year' => 2010,
                'synopsis' => 'A lone traveller crosses frozen mountains and deserts in search of Scales, the baby dragon she once nursed back to health.',
                'video' => 'Sintel/sintel-2048-stereo.mp4',
                'duration' => 888,
            ],
            [
                'slug' => 'caminandes',
                'title' => 'Caminandes',
                'year' => 2013,
                'until' => 2016,
                'synopsis' => 'Koro the llama takes on fences, berries and penguins in the wilds of Patagonia.',
                'episodes' => [
                    [
                        'title' => 'Llama Drama',
                        'synopsis' => 'Koro has trouble crossing an apparently empty road.',
                        'video' => 'Caminandes1LlamaDrama/01_llama_drama_1080p.mp4',
                        'duration' => 90,
                    ],
                    [
                        'title' => 'Gran Dillama',
                        'synopsis' => 'Koro hunts for food on the other side of a fence, and the fence has opinions.',
                        'video' => 'Caminandes2GranDillama/02_gran_dillama_1080p.mp4',
                        'duration' => 146,
                    ],
                    [
                        'title' => 'Llamigos',
                        'synopsis' => 'Koro meets Oti, a pesky penguin, in a battle over the last tasty berries of winter.',
                        'video' => 'CaminandesLlamigos/Caminandes_%20Llamigos-1080p.mp4',
                        'duration' => 150,
                    ],
                ],
            ],
            [
                'slug' => 'tears-of-steel',
                'title' => 'Tears of Steel',
                'year' => 2012,
                'synopsis' => 'In an Amsterdam overrun by robots, soldiers and scientists restage one moment from the past to save what is left.',
                'video' => 'Tears-of-Steel/tears_of_steel_1080p.mp4',
                'duration' => 734,
            ],
            [
                'slug' => 'cosmos-laundromat',
                'title' => 'Cosmos Laundromat',
                'year' => 2015,
                'synopsis' => 'On a desolate island, a suicidal sheep named Franck meets a salesman who offers him the gift of a lifetime. Any lifetime.',
                'video' => 'CosmosLaundromatFirstCycle/Cosmos%20Laundromat%20-%20First%20Cycle%20(1080p).mp4',
                'duration' => 731,
            ],
            [
                'slug' => 'sprite-fright',
                'title' => 'Sprite Fright',
                'year' => 2021,
                'synopsis' => 'Rowdy teenagers trek into an isolated forest and meet peaceful mushroom creatures, who turn out to be a force of nature.',
                'video' => 'sprite-fright/Sprite%20Fright%20-%20Open%20Movie%20by%20Blender%20Studio-804p.mp4',
                'duration' => 630,
            ],
            [
                'slug' => 'elephants-dream',
                'title' => 'Elephants Dream',
                'year' => 2006,
                'synopsis' => 'Two men wander a vast, shifting machine. One of them is sure he understands it.',
                'video' => 'ElephantsDream/ed_hd.mp4',
                'duration' => 654,
            ],

            // In the public domain.
            [
                'slug' => 'night-of-the-living-dead',
                'title' => 'Night of the Living Dead',
                'year' => 1968,
                'synopsis' => 'Seven strangers barricade themselves in a Pennsylvania farmhouse as the recently dead rise and close in.',
                'video' => 'Night.Of.The.Living.Dead_1080p/NightOfTheLivingDead.mp4',
                'duration' => 5753,
            ],
            [
                'slug' => 'his-girl-friday',
                'title' => 'His Girl Friday',
                'year' => 1940,
                'synopsis' => 'A newspaper editor uses every trick he knows to keep his star reporter, and ex-wife, from remarrying.',
                'video' => 'his_girl_friday/his_girl_friday.mp4',
                'duration' => 5505,
            ],
            [
                'slug' => 'superman',
                'title' => 'Superman',
                'year' => 1941,
                'until' => 1942,
                'synopsis' => 'The Fleischer Studios cartoons that taught Superman to fly: mad scientists, mechanical monsters and runaway trains.',
                'episodes' => [
                    [
                        'title' => 'The Mad Scientist',
                        'synopsis' => 'A scientist threatens Metropolis with his Electrothanasia-Ray.',
                        'video' => 'Superman_cartoons/superman_(1941).mp4',
                        'duration' => 621,
                    ],
                    [
                        'title' => 'The Mechanical Monsters',
                        'synopsis' => 'An inventor sends an army of flying robots to rob the city.',
                        'video' => 'Superman_cartoons/Superman_Mechanical-Monsters.mp4',
                        'duration' => 611,
                    ],
                    [
                        'title' => 'Billion Dollar Limited',
                        'synopsis' => 'Masked robbers go after a train carrying a billion dollars in gold.',
                        'video' => 'Superman_cartoons/superman-billion_dollar_limited.mp4',
                        'duration' => 505,
                    ],
                    [
                        'title' => 'The Arctic Giant',
                        'synopsis' => 'A frozen tyrannosaur thaws out in the Metropolis museum.',
                        'video' => 'Superman_cartoons/The_Arctic_Giant_(1942).mp4',
                        'duration' => 508,
                    ],
                    [
                        'title' => 'The Bulleteers',
                        'synopsis' => 'A gang with a rocket car holds the city to ransom.',
                        'video' => 'Superman_cartoons/The_Bulleteers_(1942).mp4',
                        'duration' => 475,
                    ],
                    [
                        'title' => 'The Magnetic Telescope',
                        'synopsis' => 'An astronomer pulls a comet towards the Earth, and loses control of it.',
                        'video' => 'Superman_cartoons/The_Magnetic_Telescope_(1942).mp4',
                        'duration' => 460,
                    ],
                    [
                        'title' => 'Electric Earthquake',
                        'synopsis' => 'A scientist threatens to shake Manhattan into the sea.',
                        'video' => 'Superman_cartoons/superman_electric_earthquake.mp4',
                        'duration' => 523,
                    ],
                    [
                        'title' => 'Volcano',
                        'synopsis' => 'Lois and Clark cover a volcano that is about to wake up.',
                        'video' => 'Superman_cartoons/Volcano_(1942).mp4',
                        'duration' => 466,
                    ],
                ],
            ],
            [
                'slug' => 'the-general',
                'title' => 'The General',
                'year' => 1926,
                'language' => 'Silent',
                'synopsis' => 'When Union spies steal his beloved locomotive, a Southern engineer chases them down the line single-handed.',
                'video' => 'TheGeneral_201312/The-General-v2.mp4',
                'duration' => 4714,
            ],
            [
                'slug' => 'sherlock-jr',
                'title' => 'Sherlock Jr.',
                'year' => 1924,
                'language' => 'Silent',
                'synopsis' => 'A film projectionist who longs to be a detective falls asleep and walks straight into the movie he is showing.',
                'video' => 'MyMovie_20190318/My%20Movie.mp4',
                'duration' => 2648,
            ],
            [
                'slug' => 'a-trip-to-the-moon',
                'title' => 'A Trip to the Moon',
                'year' => 1902,
                'language' => 'Silent',
                'synopsis' => 'A band of astronomers fire themselves at the Moon in a cannon-propelled capsule, and meet the locals.',
                'video' => 'ATripToTheMoonGeorgeMelies/A%20Trip%20to%20the%20Moon-George%20M%C3%A9li%C3%A8s.mp4',
                'duration' => 772,
            ],
            [
                'slug' => 'house-on-haunted-hill',
                'title' => 'House on Haunted Hill',
                'year' => 1959,
                'synopsis' => 'An eccentric millionaire offers five strangers $10,000 each to spend one night in a house with a murderous past.',
                'video' => 'house_on_haunted_hill_ipod/house_on_haunted_hill.mp4',
                'duration' => 4483,
            ],
            [
                'slug' => 'nosferatu',
                'title' => 'Nosferatu',
                'year' => 1922,
                'language' => 'Silent',
                'synopsis' => 'A young estate agent travels to Transylvania to close a deal with Count Orlok, who takes an interest in his wife.',
                'video' => 'Nosferatu_most_complete_version_93_mins./Nosferatu_1922_Symphony_of_Horror_512kb.mp4',
                'duration' => 5602,
            ],
            [
                'slug' => 'carnival-of-souls',
                'title' => 'Carnival of Souls',
                'year' => 1962,
                'synopsis' => 'After surviving a car wreck, a church organist is drawn to an abandoned lakeside carnival and the pale figure who follows her.',
                'video' => 'CarnivalofSouls/CarnivalOfSouls.mp4',
                'duration' => 4980,
            ],
            [
                'slug' => 'the-little-shop-of-horrors',
                'title' => 'The Little Shop of Horrors',
                'year' => 1960,
                'synopsis' => 'A clumsy florist’s assistant grows a plant that makes the shop famous. It only asks for one thing in return.',
                'video' => 'TheLittleShopOfHorrors1960_765/TheLittleShopOfHorrors1960.mp4',
                'duration' => 4288,
            ],
            [
                'slug' => 'steamboat-willie',
                'title' => 'Steamboat Willie',
                'year' => 1928,
                'synopsis' => 'A mischievous deckhand whistles his way down the river and turns the cargo into an orchestra.',
                'video' => 'steamboat-willie_1928/steamboat-willie_1928.ia.mp4',
                'duration' => 461,
            ],
            [
                'slug' => 'plan-9-from-outer-space',
                'title' => 'Plan 9 from Outer Space',
                'year' => 1959,
                'synopsis' => 'Aliens raise the dead to stop humanity building a doomsday weapon. Often called the worst film ever made.',
                'video' => 'plan-9-from-outer-space/plan-9-from-outer-space.mp4',
                'duration' => 4700,
            ],
        ];
    }
}
