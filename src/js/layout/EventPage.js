import { ScrollTrigger } from 'gsap/ScrollTrigger';

const EventPage = ( $ ) => {
	const normalize = ( value ) => ( value || '' ).toString().trim().toLowerCase();
	const ALL_VALUES = new Set( [ '', 'all', '*', 'any', 'alle', 'tous', 'tout', 'toutes' ] );

	const getLocationSelects = () => Array.from( document.querySelectorAll( '#location, #location-m, select[name="location"], select[name="location-m"]' ) );
	const getEventSelect = () => document.querySelector( '#event-type, select[name="event-type"]' );

	if (
		! getLocationSelects().length &&
		! getEventSelect() &&
		! document.querySelector( '.filter-btn, [data-location], [data-event], .event-items, .section-events, .no-event-section, #no-event-section, .no-events-section, #no-events-section, .no-events, #no-events' )
	) {
		return;
	}

	const getFilterData = ( select ) => {
		if ( ! select || select.selectedIndex < 0 ) {
			return null;
		}

		const option = select.options[ select.selectedIndex ];
		if ( ! option || option.disabled ) {
			return null;
		}

		const value = normalize( select.value );
		const text = normalize( option.textContent );

		if ( ALL_VALUES.has( value ) || ALL_VALUES.has( text ) ) {
			return null;
		}

		return { value, text };
	};

	const getActiveLocationSelect = () => {
		const selects = getLocationSelects();
		return selects.find( ( s ) => getFilterData( s ) ) || selects[ 0 ] || null;
	};

	const matchFilter = ( itemValRaw, filterData ) => {
		if ( ! filterData ) {
			return true;
		}

		const itemVal = normalize( itemValRaw );
		if ( ! itemVal ) {
			return false;
		}

		const { value, text } = filterData;
		if ( itemVal === value || itemVal === text ) {
			return true;
		}

		const parts = itemVal.split( /[,|\s]+/ ).map( ( s ) => s.trim() ).filter( Boolean );
		if ( ( value && parts.includes( value ) ) || ( text && parts.includes( text ) ) ) {
			return true;
		}

		return ( value && ( itemVal.includes( value ) || value.includes( itemVal ) ) ) ||
			( text && ( itemVal.includes( text ) || text.includes( itemVal ) ) );
	};

	const syncLocationSelects = ( sourceEl ) => {
		if ( ! sourceEl ) {
			return;
		}

		const val = normalize( sourceEl.value );
		const sourceText = normalize( sourceEl.options?.[ sourceEl.selectedIndex ]?.textContent );

		getLocationSelects().forEach( ( select ) => {
			if ( select === sourceEl ) {
				return;
			}

			const options = Array.from( select.options || [] );
			const isAll = ALL_VALUES.has( val ) || ALL_VALUES.has( sourceText );
			const opt = isAll
				? options.find( ( o ) => ALL_VALUES.has( normalize( o.value ) ) || ALL_VALUES.has( normalize( o.textContent ) ) ) || options[ 0 ]
				: options.find( ( o ) => {
					const oVal = normalize( o.value );
					const oText = normalize( o.textContent );
					return oVal === val || oText === sourceText || oText === val || oVal === sourceText;
				} );

			if ( ! opt ) {
				return;
			}

			select.value = opt.value;
			select.selectedIndex = opt.index;

			const $select = $( select );
			$select.val( opt.value ).prop( 'selectedIndex', opt.index );

			if ( typeof $select.selectric === 'function' ) {
				try {
					$select.selectric( 'refresh' );
				} catch ( err ) {
					// fallback
				}
			}

			const $wrapper = $select.closest( '.selectric-wrapper' );
			if ( $wrapper.length ) {
				$wrapper.find( '.label' ).text( ( opt.textContent || opt.value ).trim() );
				$wrapper.find( '.selectric-items li' ).removeClass( 'selected highlighted' );
				$wrapper.find( `.selectric-items li[data-index="${ opt.index }"]` ).addClass( 'selected highlighted' );
			}
		} );
	};

	const syncFilterButtons = ( filterData ) => {
		$( '.filter-btn' ).each( function () {
			const $btn = $( this );
			const target = normalize(
				$btn.attr( 'data-target' ) ||
				$btn.data( 'target' ) ||
				$btn.attr( 'data-event' ) ||
				$btn.attr( 'data-filter' ) ||
				$btn.attr( 'data-value' ) ||
				$btn.text(),
			);

			if ( ! filterData ) {
				$btn.toggleClass( 'active', ALL_VALUES.has( target ) );
			} else {
				const isMatch = (
					target === filterData.value ||
					target === filterData.text ||
					( target && ( filterData.value.includes( target ) || target.includes( filterData.value ) ) ) ||
					( target && ( filterData.text.includes( target ) || target.includes( filterData.text ) ) )
				);
				$btn.toggleClass( 'active', isMatch );
			}
		} );
	};

	const applyFilters = () => {
		const locationData = getFilterData( getActiveLocationSelect() );
		const eventData = getFilterData( getEventSelect() );

		const eventItems = document.querySelectorAll( '.event-item, [data-location], [data-event]' );
		eventItems.forEach( ( item ) => {
			let visible = true;

			if ( locationData && item.hasAttribute( 'data-location' ) ) {
				visible = visible && matchFilter( item.dataset.location || item.getAttribute( 'data-location' ), locationData );
			}

			if ( eventData && item.hasAttribute( 'data-event' ) ) {
				visible = visible && matchFilter( item.dataset.event || item.getAttribute( 'data-event' ), eventData );
			}

			item.style.display = visible ? '' : 'none';
		} );

		const eventSections = document.querySelectorAll( '.section-events' );
		let hasVisibleSection = false;

		if ( eventSections.length > 0 ) {
			eventSections.forEach( ( section ) => {
				const sectionItems = Array.from( eventItems ).filter( ( item ) => section.contains( item ) );
				let isSectionVisible;

				if ( sectionItems.length > 0 ) {
					isSectionVisible = sectionItems.some( ( item ) => item.style.display !== 'none' );
				} else {
					const otherItems = section.querySelectorAll( '.event-item, [data-location], [data-event], .event-items > *' );
					isSectionVisible = otherItems.length > 0
						? Array.from( otherItems ).some( ( item ) => item.style.display !== 'none' )
						: false;
				}

				section.style.display = isSectionVisible ? '' : 'none';

				if ( isSectionVisible ) {
					hasVisibleSection = true;
				}
			} );
		} else {
			hasVisibleSection = eventItems.length > 0 && Array.from( eventItems ).some( ( item ) => item.style.display !== 'none' );
		}

		const noEventElements = document.querySelectorAll(
			'.no-event-section, #no-event-section, .no-events-section, #no-events-section, .no-events, #no-events'
		);
		noEventElements.forEach( ( noEventsEl ) => {
			if ( hasVisibleSection ) {
				noEventsEl.style.display = 'none';
			} else {
				noEventsEl.style.display = noEventsEl.classList.contains( 'no-events' ) ? 'flex' : 'block';
			}
		} );

		syncFilterButtons( eventData );

		try {
			ScrollTrigger?.refresh?.();
		} catch ( err ) {
			// ignore
		}
	};

	const setEventTypeFilter = ( targetRaw ) => {
		const evEl = getEventSelect();
		if ( ! evEl ) {
			return false;
		}

		const target = normalize( targetRaw );
		if ( ! target ) {
			return false;
		}

		const options = Array.from( evEl.options || [] );
		const isAll = ALL_VALUES.has( target );
		const option = isAll
			? options.find( ( opt ) => ALL_VALUES.has( normalize( opt.value ) ) || ALL_VALUES.has( normalize( opt.textContent ) ) ) || options[ 0 ]
			: options.find( ( opt ) => {
				const optVal = normalize( opt.value );
				const optText = normalize( opt.textContent );
				const optTarget = normalize( opt.dataset?.target || opt.dataset?.event );
				return (
					optVal === target ||
					optText === target ||
					optTarget === target ||
					( optVal && ( optVal.includes( target ) || target.includes( optVal ) ) ) ||
					( optText && ( optText.includes( target ) || target.includes( optText ) ) )
				);
			} );

		if ( ! option ) {
			return false;
		}

		evEl.value = option.value;
		evEl.selectedIndex = option.index;

		const $select = $( evEl );
		$select.val( option.value ).prop( 'selectedIndex', option.index );

		if ( typeof $select.selectric === 'function' ) {
			try {
				$select.selectric( 'refresh' );
			} catch ( err ) {
				// fallback
			}
		}

		const $wrapper = $select.closest( '.selectric-wrapper' );
		if ( $wrapper.length ) {
			$wrapper.find( '.label' ).text( ( option.textContent || option.value ).trim() );
			$wrapper.find( '.selectric-items li' ).removeClass( 'selected highlighted' );
			$wrapper.find( `.selectric-items li[data-index="${ option.index }"]` ).addClass( 'selected highlighted' );
		}

		$select.trigger( 'change' );
		try {
			evEl.dispatchEvent( new Event( 'change', { bubbles: true } ) );
		} catch ( err ) {
			// ignore
		}

		applyFilters();
		return true;
	};

	const onFilterBtnClick = ( e ) => {
		const btn = e.target.closest( '.filter-btn, [data-target]' );
		if ( ! btn ) {
			return;
		}

		const targetRaw =
			btn.getAttribute( 'data-target' ) ||
			$( btn ).data( 'target' ) ||
			btn.getAttribute( 'data-event' ) ||
			btn.getAttribute( 'data-filter' ) ||
			btn.getAttribute( 'data-value' ) ||
			btn.textContent ||
			'';

		if ( targetRaw ) {
			setEventTypeFilter( targetRaw );
		}
	};

	$( document )
		.off( 'change.eventPage' )
		.on( 'change.eventPage', '#location, #location-m, #event-type, select[name="location"], select[name="location-m"], select[name="event-type"]', function ( e ) {
			if ( e && e.target && ( e.target.id === 'location' || e.target.id === 'location-m' || e.target.name === 'location' || e.target.name === 'location-m' ) ) {
				syncLocationSelects( e.target );
			}
			applyFilters();
		} );

	document.addEventListener( 'click', onFilterBtnClick, true );

	applyFilters();
};

export default EventPage;
