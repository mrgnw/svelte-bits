<style>
	:global(::view-transition-group(.slideshow-photo)) {
		animation-duration: 440ms;
		animation-timing-function: var(--slideshow-ease, cubic-bezier(0.23, 1, 0.32, 1));
	}

	:global(::view-transition-old(.slideshow-photo)),
	:global(::view-transition-new(.slideshow-photo)) {
		height: 100%;
		object-fit: cover;
	}
</style>
