<?php

namespace App\Providers;

use Illuminate\Support\ServiceProvider;
use App\Models\LmsUserBadge;
use App\Models\LmsUserCertificate;
use App\Observers\BadgeObserver;
use App\Observers\CertificateObserver;



class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        if (is_dir(base_path('../api'))) {
            $this->app->usePublicPath(base_path('../api'));
        }
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Register model observers
        LmsUserBadge::observe(BadgeObserver::class);
        LmsUserCertificate::observe(CertificateObserver::class);
    }
}
