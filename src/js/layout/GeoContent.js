const GeoContent = ( $ ) => {
	const loadGeo = ( elements ) => {
		const ids = elements.map( ( el ) => el.dataset.id ).filter( Boolean );
		if ( ! ids.length ) return $.Deferred().resolve().promise();

		return $.ajax( {
			type: 'POST',
			url: appData.ajaxUrl,
			data: {
				action: appData.actionGeo,
				nonce: appData.nonceGeo,
				ids,
				country: appData.country || 'BE',
			},
			cache: false,
			success: function( res ) {
				if ( ! res.success || ! res.data ) return;

				const blocks = Array.isArray( res.data )
					? res.data
					: Array.isArray( res.data.blocks )
						? res.data.blocks
						: Object.keys( res.data )
							.filter( ( key ) => /^\d+$/.test( key ) )
							.sort( ( a, b ) => Number( a ) - Number( b ) )
							.map( ( key ) => res.data[ key ] );

				blocks.forEach( ( item ) => {
					if ( ! item || ! item.id || typeof item.content !== 'string' ) return;
					if ( ! ids.includes( String( item.id ) ) && ! ids.includes( Number( item.id ) ) ) return;

					const targets = elements.filter( ( el ) => String( el.dataset.id ) === String( item.id ) );
					targets.forEach( ( el ) => {
						let content = item.content;
						if ( content.includes( 'id="#' ) ) {
							content = content.replace( /id="#([^"]+)"/g, 'id="$1"' );
						}
						$( el ).html( content );
					} );
				} );
			},
			error: function( xhr ) {
				console.log( 'error...', xhr );
			}
		} );
	};

	const runWithCurrentMobileDelay = ( callback ) => {
		if ( window.innerWidth <= 768 ) {
			if ( window.requestIdleCallback ) {
				window.requestIdleCallback( () => setTimeout( callback, 1000 ) );
			} else {
				setTimeout( callback, 2000 );
			}
		} else {
			callback();
		}
	};

	const all = Array.from( document.querySelectorAll( '.geo-content-shortcode' ) );
	const priceEls = all.filter( ( el ) => el.dataset.code !== '1' );
	const codeEls = all.filter( ( el ) => el.dataset.code === '1' );

	if ( priceEls.length ) {
		loadGeo( priceEls ).always( () => {
			document.dispatchEvent( new CustomEvent( 'antara:geo-ready' ) );
		} );
	} else {
		document.dispatchEvent( new CustomEvent( 'antara:geo-ready' ) );
	}

	if ( codeEls.length ) {
		runWithCurrentMobileDelay( () => loadGeo( codeEls ) );
	}

	$( document ).on( 'click', '.open-popup', function( e ) {
		e.preventDefault();
		$( this ).parents('.brxe-block').addClass('open-modal');
		if($(this).data('target')){
			$( '.'+$(this).data('target') ).addClass('popup-cal-open');
			$('body').addClass('popup-active')
		}else if($(this).data('target')){
			$( this ).parents('.brxe-block').find( '.'+$(this).data('target') ).addClass('popup-cal-open');
			$('body').addClass('popup-active')
		}else{
			$( this ).parent().find( '.popup-cal' ).addClass('popup-cal-open');
			$('body').addClass('popup-active')
		}
	} );

	$( document ).on( 'click', '.close-popup', function( e ) {
		e.preventDefault();
		$( this ).parents('.brxe-block').removeClass('open-modal');
		$( this ).closest( '.popup-cal' ).removeClass('popup-cal-open');
		$('body').removeClass('popup-active');
	} );
	$('.modal-events .close').click(function(){
		$(this).parents( '.modal-events' ).removeClass('popup-cal-open'); 
		$('body').removeClass('popup-active'); 
	});
	$(document).mouseup(function (e)  {
		var folder = $(".modal-content").parent();
		if (!folder.is(e.target) && folder.has(e.target).length === 0) {
			folder.removeClass('popup-cal-open');
		}
	});

	
};

export default GeoContent;
